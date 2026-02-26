"""Dashboard routes"""
import logging
from fastapi import APIRouter, Depends, HTTPException, Request

from rate_limiter import limiter, user_key
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models.database import get_db
from models.user import User
from models.repository import Repository
from models.scan import Scan, Finding
from services.auth import get_current_user
from services.email import EmailService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/stats")
@limiter.limit("30/minute", key_func=user_key)
async def get_dashboard_stats(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get dashboard statistics"""
    # Total repos
    repos_result = await db.execute(
        select(Repository).where(Repository.user_id == current_user.id)
    )
    total_repos = len(repos_result.scalars().all())
    
    # Selected repos
    selected_result = await db.execute(
        select(Repository).where(
            Repository.user_id == current_user.id,
            Repository.selected == True
        )
    )
    selected_repos = len(selected_result.scalars().all())
    
    # Total scans
    scans_result = await db.execute(
        select(Scan).where(Scan.user_id == current_user.id)
    )
    all_scans = scans_result.scalars().all()
    total_scans = len(all_scans)
    
    # Total secrets and files
    total_secrets = sum(s.secrets_found for s in all_scans)
    total_files = sum(s.files_scanned for s in all_scans)
    
    # Findings by severity
    findings_result = await db.execute(
        select(Finding).join(Scan).where(Scan.user_id == current_user.id)
    )
    all_findings = findings_result.scalars().all()
    
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    for f in all_findings:
        if f.severity in severity_counts:
            severity_counts[f.severity] += 1
    
    return {
        "total_repositories": total_repos,
        "selected_repositories": selected_repos,
        "total_scans": total_scans,
        "total_secrets_found": total_secrets,
        "total_files_scanned": total_files,
        "findings_by_severity": severity_counts
    }


# Test email endpoint
email_router = APIRouter(tags=["email"])

@email_router.post("/test-email")
@limiter.limit("3/minute", key_func=user_key)
async def send_test_email(
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """Send a test email to the user"""
    if not current_user.email:
        raise HTTPException(status_code=400, detail="No email address on file")
    
    result = await EmailService.send_test_email(current_user.email, current_user.username)
    
    if result:
        return {"message": "Test email sent successfully"}
    else:
        raise HTTPException(status_code=500, detail="Failed to send email")
