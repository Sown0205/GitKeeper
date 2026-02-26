"""Payment routes"""
import logging
from fastapi import APIRouter, Depends, HTTPException, Request

from rate_limiter import limiter, user_key
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from config.settings import PAYMENT_TIERS, STRIPE_PUBLISHABLE_KEY
from models.database import get_db
from models.user import User
from services.auth import get_current_user
from services.payment import PaymentService, get_user_limits

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/payments", tags=["payments"])

class CheckoutRequest(BaseModel):
    tier: str  # pro or ultimate
    origin_url: str

@router.get("/tiers")
@limiter.limit("30/minute")  # public config endpoint
async def get_payment_tiers(request: Request):
    """Get available payment tiers"""
    return {
        "tiers": PAYMENT_TIERS,
        "publishable_key": STRIPE_PUBLISHABLE_KEY
    }

@router.get("/my-tier")
@limiter.limit("30/minute", key_func=user_key)
async def get_my_tier(
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """Get current user's tier and limits"""
    limits = get_user_limits(current_user.tier)
    return {
        "tier": current_user.tier,
        "limits": limits
    }

@router.post("/checkout")
@limiter.limit("10/minute", key_func=user_key)
async def create_checkout(
    request: Request,
    checkout_request: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a Stripe checkout session"""
    if checkout_request.tier not in ['pro', 'ultimate']:
        raise HTTPException(status_code=400, detail="Invalid tier. Choose 'pro' or 'ultimate'")
    
    # Check if user already has this tier or higher
    tier_order = {'free': 0, 'pro': 1, 'ultimate': 2}
    if tier_order.get(current_user.tier, 0) >= tier_order.get(checkout_request.tier, 0):
        raise HTTPException(status_code=400, detail="You already have this tier or a higher one")
    
    try:
        payment_service = PaymentService(request)
        session = await payment_service.create_checkout_session(
            user=current_user,
            tier=checkout_request.tier,
            origin_url=checkout_request.origin_url,
            db=db
        )
        return {"checkout_url": session.checkout_url, "session_id": session.session_id}
    except Exception as e:
        logger.error(f"Checkout error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/status/{session_id}")
@limiter.limit("10/minute", key_func=user_key)
async def check_payment_status(
    request: Request,
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Check payment status and update user tier if completed"""
    try:
        payment_service = PaymentService(request)
        status = await payment_service.check_payment_status(session_id, db)
        return status
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Status check error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# Stripe webhook router
stripe_webhook_router = APIRouter(prefix="/stripe", tags=["stripe"])

@stripe_webhook_router.post("/webhook")
@limiter.limit("60/minute")  # IP based; stripe will call this
async def stripe_webhook_handler(
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Handle Stripe webhook events"""
    body = await request.body()
    signature = request.headers.get("Stripe-Signature")
    
    try:
        payment_service = PaymentService(request)
        result = await payment_service.handle_webhook(body, signature, db)
        return result
    except Exception as e:
        logger.error(f"Stripe webhook error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
