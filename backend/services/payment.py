"""Payment service using Stripe"""
import logging
import json
from typing import Optional
from dataclasses import dataclass
import stripe
from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from config.settings import STRIPE_API_KEY, STRIPE_WEBHOOK_SECRET, PAYMENT_TIERS
from models.user import User
from models.payment import PaymentTransaction
from models.database import utc_now

logger = logging.getLogger(__name__)


@dataclass
class CheckoutSessionResponse:
    session_id: str
    checkout_url: str


@dataclass
class CheckoutStatusResponse:
    status: str
    payment_status: str
    amount_total: int
    currency: str


class PaymentService:
    def __init__(self, request: Request):
        self.api_key = STRIPE_API_KEY
        stripe.api_key = self.api_key
        host_url = str(request.base_url).rstrip('/')
        self.webhook_url = f"{host_url}/api/stripe/webhook"

    async def create_checkout_session(
        self,
        user: User,
        tier: str,
        origin_url: str,
        db: AsyncSession
    ) -> CheckoutSessionResponse:
        """Create a Stripe checkout session for tier upgrade"""
        if tier not in ['pro', 'ultimate']:
            raise ValueError("Invalid tier")

        tier_config = PAYMENT_TIERS[tier]
        amount_dollars = tier_config['price']
        amount_cents = int(amount_dollars * 100)  # Convert to cents as integer

        success_url = f"{origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{origin_url}/pricing"

        metadata = {
            "user_id": user.id,
            "tier": tier,
            "username": user.username
        }

        # Create Stripe checkout session
        session = stripe.checkout.Session.create(
            payment_method_types=['card'],
            line_items=[{
                'price_data': {
                    'currency': 'usd',
                    'product_data': {
                        'name': f'GitKeeper {tier.capitalize()} Plan',
                        'description': f'Upgrade to {tier.capitalize()} tier',
                    },
                    'unit_amount': amount_cents,
                },
                'quantity': 1,
            }],
            mode='payment',
            success_url=success_url,
            cancel_url=cancel_url,
            metadata=metadata,
            customer_email=user.email if hasattr(user, 'email') and user.email else None,
        )

        # Create pending transaction record
        transaction = PaymentTransaction(
            user_id=user.id,
            stripe_session_id=session.id,
            tier=tier,
            amount=amount_cents,
            currency="usd",
            status="pending",
            extra_data=json.dumps(metadata)
        )
        db.add(transaction)
        await db.commit()

        logger.info(f"Created checkout session {session.id} for user {user.id}")
        return CheckoutSessionResponse(
            session_id=session.id,
            checkout_url=session.url
        )

    async def check_payment_status(
        self,
        session_id: str,
        db: AsyncSession
    ) -> dict:
        """Check payment status and update user tier if completed"""
        # Get the transaction
        result = await db.execute(
            select(PaymentTransaction).where(PaymentTransaction.stripe_session_id == session_id)
        )
        transaction = result.scalar_one_or_none()

        if not transaction:
            raise ValueError("Transaction not found")

        # If already completed, return cached status
        if transaction.status == "completed":
            return {
                "status": "completed",
                "payment_status": transaction.payment_status,
                "tier": transaction.tier,
                "already_processed": True
            }

        # Check with Stripe
        try:
            session = stripe.checkout.Session.retrieve(session_id)

            # Update transaction
            transaction.payment_status = session.payment_status

            if session.payment_status == "paid":
                # Payment successful - update user tier
                transaction.status = "completed"
                transaction.completed_at = utc_now()

                # Update user tier
                user_result = await db.execute(
                    select(User).where(User.id == transaction.user_id)
                )
                user = user_result.scalar_one_or_none()
                if user:
                    user.tier = transaction.tier
                    logger.info(f"Upgraded user {user.id} to {transaction.tier}")

            await db.commit()

            return {
                "status": session.status,
                "payment_status": session.payment_status,
                "tier": transaction.tier,
                "amount": session.amount_total / 100,  # Convert from cents
                "currency": session.currency
            }
        except Exception as e:
            logger.error(f"Error checking payment status: {str(e)}")
            raise

    async def handle_webhook(
        self,
        request_body: bytes,
        signature: str,
        db: AsyncSession
    ) -> dict:
        """Handle Stripe webhook events"""
        try:
            # Verify webhook signature
            event = stripe.Webhook.construct_event(
                request_body,
                signature,
                STRIPE_WEBHOOK_SECRET
            )

            # Handle checkout.session.completed event
            if event['type'] == 'checkout.session.completed':
                session = event['data']['object']
                session_id = session['id']
                payment_status = session.get('payment_status', 'unknown')

                if payment_status == "paid":
                    # Find and update the transaction
                    result = await db.execute(
                        select(PaymentTransaction).where(PaymentTransaction.stripe_session_id == session_id)
                    )
                    transaction = result.scalar_one_or_none()

                    if transaction and transaction.status != "completed":
                        transaction.status = "completed"
                        transaction.payment_status = "paid"
                        transaction.completed_at = utc_now()

                        # Update user tier
                        user_result = await db.execute(
                            select(User).where(User.id == transaction.user_id)
                        )
                        user = user_result.scalar_one_or_none()
                        if user:
                            user.tier = transaction.tier

                        await db.commit()
                        logger.info(f"Webhook: Upgraded user {transaction.user_id} to {transaction.tier}")

                return {
                    "event_type": event['type'],
                    "session_id": session_id,
                    "payment_status": payment_status
                }

            return {
                "event_type": event['type'],
                "session_id": None,
                "payment_status": None
            }
        except stripe.error.SignatureVerificationError as e:
            logger.error(f"Webhook signature verification failed: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Webhook error: {str(e)}")
            raise


def get_user_limits(tier: str) -> dict:
    """Get the limits for a user's tier"""
    tier_config = PAYMENT_TIERS.get(tier, PAYMENT_TIERS['free'])
    return {
        "max_repos": tier_config['max_repos'],
        "max_webhooks": tier_config['max_webhooks'],
        "features": tier_config['features']
    }


def check_repo_limit(user: User, selected_count: int) -> tuple[bool, str]:
    """Check if user can select more repositories"""
    limits = get_user_limits(user.tier)
    max_repos = limits['max_repos']

    if max_repos == -1:  # Unlimited
        return True, ""

    if selected_count > max_repos:
        return False, f"Your {user.tier.capitalize()} plan allows up to {max_repos} repositories. Upgrade to Pro or Ultimate for unlimited repos."

    return True, ""


def check_webhook_limit(user: User, current_webhooks: int) -> tuple[bool, str]:
    """Check if user can create more webhooks"""
    limits = get_user_limits(user.tier)
    max_webhooks = limits['max_webhooks']

    if max_webhooks == -1:  # Unlimited
        return True, ""

    if current_webhooks >= max_webhooks:
        tier_name = user.tier.capitalize()
        if user.tier == 'free':
            return False, f"Free tier allows only {max_webhooks} webhook. Upgrade to Pro for 3 webhooks or Ultimate for unlimited."
        elif user.tier == 'pro':
            return False, f"Pro tier allows up to {max_webhooks} webhooks. Upgrade to Ultimate for unlimited webhooks."

    return True, ""
