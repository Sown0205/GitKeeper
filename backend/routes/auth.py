"""Authentication routes"""
import logging
from fastapi import APIRouter, Depends, HTTPException, Query, Request

# rate limiter
from rate_limiter import limiter
from rate_limiter import user_key
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import httpx

from config.settings import (
    GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, GITHUB_REDIRECT_URI, FRONTEND_URL
)
from models.database import get_db
from models.user import User
from services.auth import AuthService, get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])

@router.get("/github")
@limiter.limit("10/minute")  # public/IP-limited since it's unauthenticated
async def github_login(request: Request):
    """Initiate GitHub OAuth login"""
    auth_url = (
        f"https://github.com/login/oauth/authorize"
        f"?client_id={GITHUB_CLIENT_ID}"
        f"&redirect_uri={GITHUB_REDIRECT_URI}"
        f"&scope=repo read:user user:email"
    )
    return {"auth_url": auth_url}

@router.get("/github/callback")
@limiter.limit("20/minute")  # callback can be invoked by GitHub quickly
async def github_callback(
    request: Request,
    code: str = Query(...),
    db: AsyncSession = Depends(get_db)
):
    """Handle GitHub OAuth callback"""
    try:
        async with httpx.AsyncClient() as client:
            # Exchange code for token
            token_response = await client.post(
                "https://github.com/login/oauth/access_token",
                data={
                    "client_id": GITHUB_CLIENT_ID,
                    "client_secret": GITHUB_CLIENT_SECRET,
                    "code": code
                },
                headers={"Accept": "application/json"}
            )
            token_data = token_response.json()
            
            if "error" in token_data:
                logger.error(f"GitHub OAuth error: {token_data}")
                raise HTTPException(status_code=400, detail="GitHub authentication failed")
            
            access_token = token_data.get("access_token")
            
            # Get user info
            user_response = await client.get(
                "https://api.github.com/user",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json"
                }
            )
            user_data = user_response.json()
            
            # Get primary email
            email_response = await client.get(
                "https://api.github.com/user/emails",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json"
                }
            )
            emails = email_response.json()
            primary_email = next(
                (e["email"] for e in emails if e.get("primary")),
                user_data.get("email")
            )
        
        # Find or create user
        github_id = str(user_data["id"])
        result = await db.execute(select(User).where(User.github_id == github_id))
        user = result.scalar_one_or_none()
        
        if user:
            # Update existing user
            user.username = user_data["login"]
            user.email = primary_email
            user.avatar_url = user_data.get("avatar_url")
            user.github_token = access_token
        else:
            # Create new user
            user = User(
                github_id=github_id,
                username=user_data["login"],
                email=primary_email,
                avatar_url=user_data.get("avatar_url"),
                github_token=access_token,
                tier='free'
            )
            db.add(user)
        
        await db.commit()
        await db.refresh(user)
        
        # Create JWT token
        token = AuthService.create_token(user.id)
        
        # Redirect to frontend with token
        return RedirectResponse(f"{FRONTEND_URL}/auth/callback?token={token}")
        
    except Exception as e:
        logger.error(f"Auth callback error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/me")
@limiter.limit("30/minute", key_func=user_key)
async def get_current_user_info(
    request: Request,
    current_user: User = Depends(get_current_user)
):
    """Get current authenticated user info"""
    return {
        "id": current_user.id,
        "github_id": current_user.github_id,
        "username": current_user.username,
        "email": current_user.email,
        "avatar_url": current_user.avatar_url,
        "tier": current_user.tier,
        "created_at": current_user.created_at
    }
