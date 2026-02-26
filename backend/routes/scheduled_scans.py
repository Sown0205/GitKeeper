"""Scheduled scan routes"""
import logging
from typing import Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Request

from rate_limiter import limiter, user_key
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, validator

from models.database import get_db, utc_now
from models.user import User
from models.repository import Repository
from models.scheduled_scan import ScheduledScan
from services.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/scheduled-scans", tags=["scheduled-scans"])

class ScheduleScanRequest(BaseModel):
    repository_id: str
    schedule_type: str  # daily, weekly, monthly
    schedule_hour: int = 0
    schedule_day: Optional[int] = None
    
    @validator('schedule_type')
    def validate_schedule_type(cls, v):
        if v not in ['daily', 'weekly', 'monthly']:
            raise ValueError('schedule_type must be daily, weekly, or monthly')
        return v
    
    @validator('schedule_hour')
    def validate_hour(cls, v):
        if v < 0 or v > 23:
            raise ValueError('schedule_hour must be between 0 and 23')
        return v

def calculate_next_run(schedule_type: str, schedule_hour: int, schedule_day: Optional[int] = None) -> datetime:
    """Calculate the next run time"""
    now = utc_now()
    
    if schedule_type == 'daily':
        next_run = now.replace(hour=schedule_hour, minute=0, second=0, microsecond=0)
        if next_run <= now:
            next_run += timedelta(days=1)
    elif schedule_type == 'weekly':
        days_ahead = (schedule_day or 0) - now.weekday()
        if days_ahead <= 0:
            days_ahead += 7
        next_run = now + timedelta(days=days_ahead)
        next_run = next_run.replace(hour=schedule_hour, minute=0, second=0, microsecond=0)
    else:  # monthly
        next_run = now.replace(day=schedule_day or 1, hour=schedule_hour, minute=0, second=0, microsecond=0)
        if next_run <= now:
            if now.month == 12:
                next_run = next_run.replace(year=now.year + 1, month=1)
            else:
                next_run = next_run.replace(month=now.month + 1)
    
    return next_run

@router.get("")
@limiter.limit("30/minute", key_func=user_key)
async def get_scheduled_scans(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all scheduled scans for the user"""
    result = await db.execute(
        select(ScheduledScan, Repository.full_name).join(Repository).where(
            ScheduledScan.user_id == current_user.id
        )
    )
    schedules = result.all()
    return [
        {
            "id": s.ScheduledScan.id,
            "repository_id": s.ScheduledScan.repository_id,
            "repository_name": s.full_name,
            "schedule_type": s.ScheduledScan.schedule_type,
            "schedule_hour": s.ScheduledScan.schedule_hour,
            "schedule_day": s.ScheduledScan.schedule_day,
            "active": s.ScheduledScan.active,
            "last_run": s.ScheduledScan.last_run,
            "next_run": s.ScheduledScan.next_run,
            "created_at": s.ScheduledScan.created_at
        } for s in schedules
    ]

@router.post("")
@limiter.limit("10/minute", key_func=user_key)
async def create_scheduled_scan(
    request: Request,
    payload: ScheduleScanRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a scheduled scan"""
    # Verify repository
    result = await db.execute(
        select(Repository).where(
            Repository.id == request.repository_id,
            Repository.user_id == current_user.id
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Repository not found")
    
    # Check for existing schedule
    existing_result = await db.execute(
        select(ScheduledScan).where(
            ScheduledScan.repository_id == request.repository_id,
            ScheduledScan.active == True
        )
    )
    if existing_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Schedule already exists for this repository")
    
    next_run = calculate_next_run(request.schedule_type, request.schedule_hour, request.schedule_day)
    
    schedule = ScheduledScan(
        user_id=current_user.id,
        repository_id=request.repository_id,
        schedule_type=request.schedule_type,
        schedule_hour=request.schedule_hour,
        schedule_day=request.schedule_day,
        active=True,
        next_run=next_run
    )
    db.add(schedule)
    await db.commit()
    
    return {"message": "Schedule created", "schedule_id": schedule.id, "next_run": next_run}

@router.delete("/{schedule_id}")
@limiter.limit("10/minute", key_func=user_key)
async def delete_scheduled_scan(
    request: Request,
    schedule_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a scheduled scan"""
    result = await db.execute(
        select(ScheduledScan).where(
            ScheduledScan.id == schedule_id,
            ScheduledScan.user_id == current_user.id
        )
    )
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")
    
    await db.delete(schedule)
    await db.commit()
    return {"message": "Schedule deleted successfully"}

@router.patch("/{schedule_id}/toggle")
@limiter.limit("10/minute", key_func=user_key)
async def toggle_scheduled_scan(
    request: Request,
    schedule_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Toggle a scheduled scan active state"""
    result = await db.execute(
        select(ScheduledScan).where(
            ScheduledScan.id == schedule_id,
            ScheduledScan.user_id == current_user.id
        )
    )
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")
    
    schedule.active = not schedule.active
    if schedule.active:
        schedule.next_run = calculate_next_run(schedule.schedule_type, schedule.schedule_hour, schedule.schedule_day)
    
    await db.commit()
    return {"message": f"Schedule {'activated' if schedule.active else 'deactivated'}", "active": schedule.active}


# @router.post("/run")
# @limiter.limit("5/minute")  # system/IP limited; used for manual trigger only
# async def run_scheduled_scans(request: Request):
#     """Trigger scheduled scans check once. This is useful for testing and manual runs.
#        NOTE: Use this endpoint for testing the background jobs only. This endpoint will be 
#        commented out in production to avoid endpoint spamming/abusing
#     """
#     try:
#         from services import scheduler as scheduler_service
#         await scheduler_service.run_once()
#         return {"message": "Scheduler run invoked"}
#     except Exception as e:
#         logger.error(f"Failed to run scheduler on-demand: {e}")
#         raise HTTPException(status_code=500, detail=str(e))
