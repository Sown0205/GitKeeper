"""Payment Transaction model"""
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import String, Float, DateTime, ForeignKey, Text
from .database import Base, utc_now

class PaymentTransaction(Base):
    __tablename__ = 'payment_transactions'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey('users.id'), index=True)
    stripe_session_id: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    tier: Mapped[str] = mapped_column(String(20))  # pro, ultimate
    amount: Mapped[float] = mapped_column(Float)
    currency: Mapped[str] = mapped_column(String(10), default='usd')
    status: Mapped[str] = mapped_column(String(50), default='pending')  # pending, completed, failed, cancelled
    payment_status: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    extra_data: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # JSON string
