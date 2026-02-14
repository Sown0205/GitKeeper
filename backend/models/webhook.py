"""Webhook model"""
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Boolean, DateTime, ForeignKey
from .database import Base, utc_now

class Webhook(Base):
    __tablename__ = 'webhooks'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey('users.id'), index=True)
    repository_id: Mapped[str] = mapped_column(String(36), ForeignKey('repositories.id'), index=True)
    github_webhook_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    secret: Mapped[str] = mapped_column(String(100))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
