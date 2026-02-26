"""Webhook routes"""
import logging
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request, Header, BackgroundTasks

from rate_limiter import limiter, user_key
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
import httpx
import hashlib
import hmac

from config.settings import GITHUB_REDIRECT_URI, WEBHOOK_BASE_URL
from models.database import get_db, async_session
from models.user import User
from models.repository import Repository
from models.webhook import Webhook
from services.auth import get_current_user
from services.payment import check_webhook_limit

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/webhooks", tags=["webhooks"])

class WebhookRequest(BaseModel):
    repository_id: str

def verify_github_signature(payload: bytes, signature: str, secret: str) -> bool:
    """Verify GitHub webhook signature"""
    if not signature:
        return False
    try:
        sha_name, signature_hash = signature.split('=')
        if sha_name != 'sha256':
            return False
        mac = hmac.new(secret.encode(), msg=payload, digestmod=hashlib.sha256)
        return hmac.compare_digest(mac.hexdigest(), signature_hash)
    except Exception:
        return False

@router.get("")
@limiter.limit("30/minute", key_func=user_key)
async def get_webhooks(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all webhooks for the user"""
    result = await db.execute(
        select(Webhook, Repository.full_name).join(Repository).where(Webhook.user_id == current_user.id)
    )
    webhooks = result.all()
    return [
        {
            "id": w.Webhook.id,
            "repository_id": w.Webhook.repository_id,
            "repository_name": w.full_name,
            "active": w.Webhook.active,
            "created_at": w.Webhook.created_at
        } for w in webhooks
    ]

@router.post("/setup")
@limiter.limit("5/minute", key_func=user_key)
async def setup_webhook(
    request: Request,
    payload: WebhookRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Set up a GitHub webhook for a repository"""
    # Check webhook limit
    webhook_count_result = await db.execute(
        select(Webhook).where(Webhook.user_id == current_user.id, Webhook.active == True)
    )
    current_count = len(webhook_count_result.scalars().all())
    
    allowed, message = check_webhook_limit(current_user, current_count)
    if not allowed:
        raise HTTPException(status_code=403, detail=message)
    
    # Get repository
    result = await db.execute(
        select(Repository).where(
            Repository.id == request.repository_id,
            Repository.user_id == current_user.id
        )
    )
    repository = result.scalar_one_or_none()
    if not repository:
        raise HTTPException(status_code=404, detail="Repository not found")
    
    # Check for existing webhook
    existing_result = await db.execute(
        select(Webhook).where(
            Webhook.repository_id == request.repository_id,
            Webhook.active == True
        )
    )
    if existing_result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Webhook already exists for this repository")
    
    # Create webhook secret
    webhook_secret = secrets.token_hex(20)
    
    # Create GitHub webhook
    # Use WEBHOOK_BASE_URL if configured, otherwise derive from GITHUB_REDIRECT_URI
    if WEBHOOK_BASE_URL:
        webhook_url = f"{WEBHOOK_BASE_URL.rstrip('/')}/api/webhook/github"
    else:
        webhook_url = GITHUB_REDIRECT_URI.replace('/auth/github/callback', '/webhook/github')
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.github.com/repos/{repository.full_name}/hooks",
                headers={
                    "Authorization": f"Bearer {current_user.github_token}",
                    "Accept": "application/vnd.github+json"
                },
                json={
                    "name": "web",
                    "active": True,
                    "events": ["push"],
                    "config": {
                        "url": webhook_url,
                        "content_type": "json",
                        "secret": webhook_secret,
                        "insecure_ssl": "0"
                    }
                }
            )
            
            if response.status_code not in [200, 201]:
                logger.error(f"GitHub webhook creation failed: {response.text}")
                raise HTTPException(status_code=response.status_code, detail="Failed to create webhook")
            
            github_webhook_data = response.json()
        
        # Store webhook
        webhook = Webhook(
            user_id=current_user.id,
            repository_id=request.repository_id,
            github_webhook_id=str(github_webhook_data["id"]),
            secret=webhook_secret,
            active=True
        )
        db.add(webhook)
        await db.commit()
        
        return {"message": "Webhook created successfully", "webhook_id": webhook.id}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Webhook setup error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{webhook_id}")
@limiter.limit("5/minute", key_func=user_key)
async def delete_webhook(
    request: Request,
    webhook_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a webhook"""
    result = await db.execute(
        select(Webhook, Repository).join(Repository).where(
            Webhook.id == webhook_id,
            Webhook.user_id == current_user.id
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Webhook not found")
    
    webhook, repository = row
    
    # Delete from GitHub
    if webhook.github_webhook_id:
        try:
            async with httpx.AsyncClient() as client:
                await client.delete(
                    f"https://api.github.com/repos/{repository.full_name}/hooks/{webhook.github_webhook_id}",
                    headers={
                        "Authorization": f"Bearer {current_user.github_token}",
                        "Accept": "application/vnd.github+json"
                    }
                )
        except Exception as e:
            logger.warning(f"Failed to delete GitHub webhook: {str(e)}")
    
    await db.delete(webhook)
    await db.commit()
    return {"message": "Webhook deleted successfully"}


# GitHub webhook receiver (separate router)
github_webhook_router = APIRouter(prefix="/webhook", tags=["webhook"])

async def _bg_start_scan(repository_id: str, user_id: str):
    """Background task to run a scan using a fresh DB session"""
    logger.info(f"Background scan starting for repository_id={repository_id} user_id={user_id}")
    async with async_session() as session:
        try:
            from sqlalchemy import select
            from models.user import User
            from models.repository import Repository
            from routes.scans import start_scan

            # Reload user and repository in this session
            res = await session.execute(select(User).where(User.id == user_id))
            user = res.scalar_one_or_none()
            if not user:
                logger.error(f"Background scan: user {user_id} not found")
                return

            res = await session.execute(
                select(Repository).where(Repository.id == repository_id, Repository.user_id == user_id)
            )
            repository = res.scalar_one_or_none()
            if not repository:
                logger.error(f"Background scan: repository {repository_id} not found or does not belong to user {user_id}")
                return

            await start_scan(repository_id, current_user=user, db=session)
            logger.info(f"Background scan completed for repository_id={repository_id} user_id={user_id}")
        except Exception as e:
            logger.error(f"Background scan failed for {repository_id}: {e}")

@github_webhook_router.post("/github")
@limiter.limit("60/minute")  # IP based; GitHub will call this
async def github_webhook_handler(
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    x_hub_signature_256: str = Header(None),
    x_github_event: str = Header(None),
):
    """Handle GitHub webhook events"""
    body = await request.body()
    
    if x_github_event == "ping":
        return {"message": "pong"}
    
    if x_github_event != "push":
        return {"message": "Event ignored"}
    
    try:
        payload = await request.json()
        repo_full_name = payload.get("repository", {}).get("full_name")
        
        if not repo_full_name:
            raise HTTPException(status_code=400, detail="Invalid payload")
        
        # Find the webhook and verify signature
        result = await db.execute(
            select(Webhook, Repository, User).join(
                Repository, Webhook.repository_id == Repository.id
            ).join(
                User, Webhook.user_id == User.id
            ).where(
                Repository.full_name == repo_full_name,
                Webhook.active == True
            )
        )
        row = result.first()
        
        if not row:
            logger.info(f"No active webhook found for repo {repo_full_name}")
            return {"message": "No active webhook found"}
        
        webhook, repository, user = row
        
        # Verify signature
        if not verify_github_signature(body, x_hub_signature_256, webhook.secret):
            raise HTTPException(status_code=401, detail="Invalid signature")
        
        # Schedule background scan using FastAPI BackgroundTasks for reliable scheduling and observability
        try:
            background_tasks.add_task(_bg_start_scan, repository.id, user.id)
            logger.info(f"Webhook queued scan for {repo_full_name}")
            return {"message": "Scan queued", "repository": repo_full_name}
        except Exception as e:
            logger.error(f"Failed to queue background scan for {repo_full_name}: {e}")
            raise HTTPException(status_code=500, detail="Failed to queue scan")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Webhook handler error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
