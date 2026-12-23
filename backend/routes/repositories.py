"""Repository routes"""
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Request

from rate_limiter import limiter, user_key
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
import httpx

from models.database import get_db
from models.user import User
from models.repository import Repository
from models.scan import Scan
from models.webhook import Webhook
from services.auth import get_current_user
from services.payment import check_repo_limit

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/repositories", tags=["repositories"])

class RepoSelectionRequest(BaseModel):
    repository_ids: List[str]

@router.get("")
@limiter.limit("30/minute", key_func=user_key)
async def get_repositories(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get user's repositories"""
    result = await db.execute(
        select(Repository).where(Repository.user_id == current_user.id).order_by(Repository.name)
    )
    repos = result.scalars().all()
    return [
        {
            "id": r.id,
            "github_repo_id": r.github_repo_id,
            "name": r.name,
            "full_name": r.full_name,
            "description": r.description,
            "private": r.private,
            "default_branch": r.default_branch,
            "selected": r.selected
        } for r in repos
    ]

@router.post("/sync")
@limiter.limit("5/minute", key_func=user_key)
async def sync_repositories(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Sync repositories from GitHub"""
    try:
        async with httpx.AsyncClient() as client:
            all_repos = []
            page = 1
            while True:
                response = await client.get(
                    f"https://api.github.com/user/repos?per_page=100&page={page}",
                    headers={
                        "Authorization": f"Bearer {current_user.github_token}",
                        "Accept": "application/vnd.github+json"
                    }
                )
                if response.status_code != 200:
                    raise HTTPException(status_code=response.status_code, detail="Failed to fetch repositories")
                
                repos = response.json()
                if not repos:
                    break
                all_repos.extend(repos)
                page += 1
                if len(repos) < 100:
                    break
        
        # Get existing repos
        result = await db.execute(
            select(Repository).where(Repository.user_id == current_user.id)
        )
        existing_repos = {repo.github_repo_id: repo for repo in result.scalars().all()}
        
        synced_count = 0
        for repo in all_repos:
            github_repo_id = str(repo["id"])
            
            if github_repo_id in existing_repos:
                existing = existing_repos[github_repo_id]
                existing.name = repo["name"]
                existing.full_name = repo["full_name"]
                existing.description = repo.get("description")
                existing.private = repo["private"]
                existing.default_branch = repo.get("default_branch", "main")
            else:
                new_repo = Repository(
                    user_id=current_user.id,
                    github_repo_id=github_repo_id,
                    name=repo["name"],
                    full_name=repo["full_name"],
                    description=repo.get("description"),
                    private=repo["private"],
                    default_branch=repo.get("default_branch", "main"),
                    selected=False
                )
                db.add(new_repo)
            synced_count += 1
        
        await db.commit()
        return {"message": f"Synced {synced_count} repositories", "count": synced_count}
        
    except Exception as e:
        logger.error(f"Sync error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/select")
@limiter.limit("10/minute", key_func=user_key)
async def select_repositories(
    request: Request,
    payload: RepoSelectionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Select repositories for scanning"""
    # Check tier limit
    allowed, message = check_repo_limit(current_user, len(payload.repository_ids))
    if not allowed:
        raise HTTPException(status_code=403, detail=message)
    
    # Update selection
    result = await db.execute(
        select(Repository).where(Repository.user_id == current_user.id)
    )
    for repo in result.scalars().all():
        repo.selected = repo.id in payload.repository_ids
    
    await db.commit()
    return {"message": f"Updated selection for {len(payload.repository_ids)} repositories"}

@router.get("/{repository_id}")
@limiter.limit("60/minute", key_func=user_key)
async def get_repository_detail(
    request: Request,
    repository_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get detailed repository information"""
    result = await db.execute(
        select(Repository).where(
            Repository.id == repository_id,
            Repository.user_id == current_user.id
        )
    )
    repository = result.scalar_one_or_none()
    if not repository:
        raise HTTPException(status_code=404, detail="Repository not found")
    
    # Get scans
    scans_result = await db.execute(
        select(Scan).where(Scan.repository_id == repository_id).order_by(Scan.started_at.desc())
    )
    scans = scans_result.scalars().all()
    
    # Check webhook status
    webhook_result = await db.execute(
        select(Webhook).where(
            Webhook.repository_id == repository_id,
            Webhook.active == True
        )
    )
    has_webhook = webhook_result.scalar_one_or_none() is not None
    
    # Calculate stats
    total_scans = len(scans)
    total_secrets = sum(s.secrets_found for s in scans)
    total_files = sum(s.files_scanned for s in scans)
    
    return {
        "repository": {
            "id": repository.id,
            "github_repo_id": repository.github_repo_id,
            "name": repository.name,
            "full_name": repository.full_name,
            "description": repository.description,
            "private": repository.private,
            "default_branch": repository.default_branch,
            "selected": repository.selected,
            "has_webhook": has_webhook
        },
        "stats": {
            "total_scans": total_scans,
            "total_secrets_found": total_secrets,
            "total_files_scanned": total_files
        },
        "scan_history": [
            {
                "id": s.id,
                "status": s.status,
                "files_scanned": s.files_scanned,
                "secrets_found": s.secrets_found,
                "started_at": s.started_at,
                "completed_at": s.completed_at
            } for s in scans[:10]
        ]
    }
