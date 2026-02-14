"""Scheduled Scan model"""
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Boolean, DateTime, ForeignKey, Integer
from .database import Base, utc_now

class ScheduledScan(Base):
    __tablename__ = 'scheduled_scans'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey('users.id'), index=True)
    repository_id: Mapped[str] = mapped_column(String(36), ForeignKey('repositories.id'), index=True)
    schedule_type: Mapped[str] = mapped_column(String(20))  # daily, weekly, monthly
    schedule_hour: Mapped[int] = mapped_column(Integer, default=0)
    schedule_day: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_run: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    next_run: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
