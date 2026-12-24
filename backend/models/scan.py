"""Scan and Finding models"""
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Text, DateTime, ForeignKey, Integer
from .database import Base, utc_now

class Scan(Base):
    __tablename__ = 'scans'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey('users.id'), index=True)
    repository_id: Mapped[str] = mapped_column(String(36), ForeignKey('repositories.id'), index=True)
    status: Mapped[str] = mapped_column(String(50), default='pending')  # pending, scanning, completed, incomplete, failed
    files_scanned: Mapped[int] = mapped_column(Integer, default=0)
    secrets_found: Mapped[int] = mapped_column(Integer, default=0)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    user = relationship("User", back_populates="scans")
    repository = relationship("Repository", back_populates="scans")
    findings = relationship("Finding", back_populates="scan", cascade="all, delete-orphan")


class Finding(Base):
    __tablename__ = 'findings'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    scan_id: Mapped[str] = mapped_column(String(36), ForeignKey('scans.id'), index=True)
    secret_type: Mapped[str] = mapped_column(String(100))
    file_path: Mapped[str] = mapped_column(String(500))
    line_number: Mapped[int] = mapped_column(Integer, default=0)
    masked_secret: Mapped[str] = mapped_column(String(500))
    severity: Mapped[str] = mapped_column(String(20), default='high')
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    
    scan = relationship("Scan", back_populates="findings")
