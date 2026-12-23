"""Scheduler service to process scheduled scans using APScheduler"""
import logging
from typing import Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from models.database import async_session, utc_now
from models.scheduled_scan import ScheduledScan
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

_scheduler: Optional[AsyncIOScheduler] = None

async def _process_scheduled_scans():
    """Find scheduled scans that are due and run them."""
    logger.info("Scheduler: running scheduled scan check")
    try:
        async with async_session() as session:
            result = await session.execute(
                select(ScheduledScan.id).where(ScheduledScan.active == True, ScheduledScan.next_run <= utc_now())
            )
            due_ids = result.scalars().all()
    except Exception as e:
        logger.error(f"Scheduler: check failed: {e}")
        return

    if not due_ids:
        logger.debug("Scheduler: no due scheduled scans found")
        return

    # Each schedule gets its own session, so one failure can't affect the rest
    for schedule_id in due_ids:
        try:
            async with async_session() as session:
                await _run_schedule(schedule_id, session)
        except Exception as e:
            logger.error(f"Scheduler: failed to process schedule {schedule_id}: {e}")


async def _run_schedule(schedule_id: str, session: AsyncSession):
    """Run one due schedule and set its next run time."""
    # Import inside to avoid import cycles
    from models.user import User
    from routes.scans import run_scan
    from routes.scheduled_scans import calculate_next_run

    schedule = await session.get(ScheduledScan, schedule_id)
    if not schedule:
        return  # deleted since the check started

    # Move on to the next run before scanning. Otherwise a scan that fails
    # stays due and is tried again on every check.
    schedule.last_run = utc_now()
    schedule.next_run = calculate_next_run(schedule.schedule_type, schedule.schedule_hour, schedule.schedule_day)
    await session.commit()

    user = await session.get(User, schedule.user_id)
    if not user:
        logger.error(f"Scheduler: user {schedule.user_id} not found for schedule {schedule_id}")
        return

    logger.info(f"Scheduler: triggering scheduled scan for schedule_id={schedule_id} repository_id={schedule.repository_id}")
    await run_scan(schedule.repository_id, user, session)
    logger.info(f"Scheduler: completed scheduled scan for schedule_id={schedule_id}")


def start_scheduler(interval_minutes: int = 1):
    """Start the AsyncIO scheduler to run periodic checks."""
    global _scheduler
    if _scheduler and _scheduler.running:
        logger.warning("Scheduler already running")
        return

    _scheduler = AsyncIOScheduler()
    trigger = IntervalTrigger(minutes=interval_minutes)
    _scheduler.add_job(_process_scheduled_scans, trigger)
    _scheduler.start()
    logger.info("Scheduler started")


def stop_scheduler():
    """Stop the scheduler if running."""
    global _scheduler
    if _scheduler:
        try:
            _scheduler.shutdown(wait=False)
            logger.info("Scheduler shut down")
        except Exception as e:
            logger.error(f"Error shutting down scheduler: {e}")
        finally:
            _scheduler = None


async def run_once():
    """Run scheduled scans check once immediately (useful on startup)."""
    await _process_scheduled_scans()
