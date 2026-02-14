"""Scheduler service to process scheduled scans using APScheduler"""
import logging
from typing import Optional
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from models.database import async_session, utc_now
from models.scheduled_scan import ScheduledScan
from sqlalchemy import select

logger = logging.getLogger(__name__)

_scheduler: Optional[AsyncIOScheduler] = None

async def _process_scheduled_scans():
    """Find scheduled scans that are due and run them."""
    logger.info("Scheduler: running scheduled scan check")
    async with async_session() as session:
        try:
            result = await session.execute(
                select(ScheduledScan).where(ScheduledScan.active == True, ScheduledScan.next_run <= utc_now())
            )
            schedules = result.scalars().all()

            if not schedules:
                logger.debug("Scheduler: no due scheduled scans found")
                return

            # Import inside to avoid import cycles
            from sqlalchemy import select as sa_select
            from models.user import User
            from models.repository import Repository
            from routes.scans import start_scan
            from routes.scheduled_scans import calculate_next_run

            for schedule in schedules:
                try:
                    logger.info(f"Scheduler: triggering scheduled scan for schedule_id={schedule.id} repository_id={schedule.repository_id}")

                    # Reload user
                    res = await session.execute(sa_select(User).where(User.id == schedule.user_id))
                    user = res.scalar_one_or_none()
                    if not user:
                        logger.error(f"Scheduler: user {schedule.user_id} not found for schedule {schedule.id}")
                        continue

                    # Reload repository
                    res = await session.execute(
                        sa_select(Repository).where(Repository.id == schedule.repository_id, Repository.user_id == user.id)
                    )
                    repository = res.scalar_one_or_none()
                    if not repository:
                        logger.error(f"Scheduler: repository {schedule.repository_id} not found for schedule {schedule.id}")
                        continue

                    # Run the scan
                    await start_scan(schedule.repository_id, current_user=user, db=session)

                    # Update schedule last_run and next_run
                    schedule.last_run = utc_now()
                    schedule.next_run = calculate_next_run(schedule.schedule_type, schedule.schedule_hour, schedule.schedule_day)
                    await session.commit()
                    logger.info(f"Scheduler: completed scheduled scan for schedule_id={schedule.id}")

                except Exception as e:
                    logger.error(f"Scheduler: failed to process schedule {schedule.id}: {e}")
                    await session.rollback()

        except Exception as e:
            logger.error(f"Scheduler: check failed: {e}")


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
