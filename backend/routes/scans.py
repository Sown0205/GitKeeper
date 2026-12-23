"""Scan routes"""
import logging
import base64
from typing import List, Optional
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Request

from rate_limiter import limiter, user_key
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import httpx
from pydantic import BaseModel

from models.database import get_db, utc_now
from models.user import User
from models.repository import Repository
from models.scan import Scan, Finding
from services.auth import get_current_user
from services.scanner import SecretScanner, SECRET_PATTERNS, SKIP_DIRECTORIES, SKIP_EXTENSIONS, MAX_FILE_SIZE
from services.email import EmailService
from services.payment import get_user_limits

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/scans", tags=["scans"])

class ScanResponse(BaseModel):
    id: str
    repository_id: str
    repository_name: Optional[str] = None
    status: str
    files_scanned: int
    secrets_found: int
    started_at: str
    completed_at: Optional[str] = None
    error_message: Optional[str] = None

@router.get("", response_model=List[ScanResponse])
@limiter.limit("30/minute", key_func=user_key)
async def get_scans(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all scans for the user"""
    result = await db.execute(
        select(Scan, Repository.name).join(Repository).where(
            Scan.user_id == current_user.id
        ).order_by(Scan.started_at.desc())
    )
    scans = result.all()
    return [ScanResponse(
        id=scan.Scan.id,
        repository_id=scan.Scan.repository_id,
        repository_name=scan.name,
        status=scan.Scan.status,
        files_scanned=scan.Scan.files_scanned,
        secrets_found=scan.Scan.secrets_found,
        started_at=scan.Scan.started_at.isoformat(),
        completed_at=scan.Scan.completed_at.isoformat() if scan.Scan.completed_at else None,
        error_message=scan.Scan.error_message
    ) for scan in scans]

@router.get("/{scan_id}")
@limiter.limit("60/minute", key_func=user_key)
async def get_scan(
    request: Request,
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get a specific scan"""
    result = await db.execute(
        select(Scan, Repository.name).join(Repository).where(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    return {
        "id": row.Scan.id,
        "repository_id": row.Scan.repository_id,
        "repository_name": row.name,
        "status": row.Scan.status,
        "files_scanned": row.Scan.files_scanned,
        "secrets_found": row.Scan.secrets_found,
        "started_at": row.Scan.started_at,
        "completed_at": row.Scan.completed_at,
        "error_message": row.Scan.error_message
    }

@router.get("/{scan_id}/details")
@limiter.limit("60/minute", key_func=user_key)
async def get_scan_details(
    request: Request,
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get detailed scan information with grouped findings"""
    result = await db.execute(
        select(Scan, Repository).join(Repository).where(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    scan, repository = row
    
    # Get findings
    findings_result = await db.execute(
        select(Finding).where(Finding.scan_id == scan_id)
    )
    findings = findings_result.scalars().all()
    
    # Group by severity
    by_severity = {"critical": [], "high": [], "medium": [], "low": []}
    for f in findings:
        if f.severity in by_severity:
            by_severity[f.severity].append({
                "id": f.id,
                "secret_type": f.secret_type,
                "file_path": f.file_path,
                "line_number": f.line_number,
                "masked_secret": f.masked_secret,
                "created_at": f.created_at
            })
    
    # Group by type
    by_type = {}
    for f in findings:
        if f.secret_type not in by_type:
            by_type[f.secret_type] = []
        by_type[f.secret_type].append({
            "id": f.id,
            "file_path": f.file_path,
            "line_number": f.line_number,
            "masked_secret": f.masked_secret,
            "severity": f.severity,
            "created_at": f.created_at
        })
    
    # Calculate duration
    duration = None
    if scan.completed_at and scan.started_at:
        duration = (scan.completed_at - scan.started_at).total_seconds()
    
    return {
        "scan": {
            "id": scan.id,
            "status": scan.status,
            "files_scanned": scan.files_scanned,
            "secrets_found": scan.secrets_found,
            "started_at": scan.started_at,
            "completed_at": scan.completed_at,
            "duration_seconds": duration,
            "error_message": scan.error_message
        },
        "repository": {
            "id": repository.id,
            "name": repository.name,
            "full_name": repository.full_name,
            "private": repository.private,
            "default_branch": repository.default_branch
        },
        "summary": {
            "total_findings": len(findings),
            "critical_count": len(by_severity["critical"]),
            "high_count": len(by_severity["high"]),
            "medium_count": len(by_severity["medium"]),
            "low_count": len(by_severity["low"]),
            "secret_types_found": list(by_type.keys())
        },
        "findings_by_severity": by_severity,
        "findings_by_type": by_type
    }

@router.get("/{scan_id}/findings")
@limiter.limit("60/minute", key_func=user_key)
async def get_findings(
    request: Request,
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get findings for a scan"""
    # Verify scan belongs to user
    result = await db.execute(
        select(Scan).where(Scan.id == scan_id, Scan.user_id == current_user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Scan not found")
    
    findings_result = await db.execute(
        select(Finding).where(Finding.scan_id == scan_id).order_by(Finding.severity.desc())
    )
    findings = findings_result.scalars().all()
    
    return [
        {
            "id": f.id,
            "secret_type": f.secret_type,
            "file_path": f.file_path,
            "line_number": f.line_number,
            "masked_secret": f.masked_secret,
            "severity": f.severity,
            "created_at": f.created_at
        } for f in findings
    ]

@router.delete("/{scan_id}")
@limiter.limit("10/minute", key_func=user_key)
async def delete_scan(
    request: Request,
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a scan"""
    result = await db.execute(
        select(Scan).where(Scan.id == scan_id, Scan.user_id == current_user.id)
    )
    scan = result.scalar_one_or_none()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    await db.delete(scan)
    await db.commit()
    return {"message": "Scan deleted successfully"}


# Scan endpoint (mounted at /api/scan/{repository_id})
scan_router = APIRouter(prefix="/scan", tags=["scan"])

@scan_router.post("/{repository_id}")
@limiter.limit("5/minute", key_func=user_key)
async def start_scan(
    request: Request,
    repository_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Start a scan for a repository"""
    return await run_scan(repository_id, current_user, db)


async def run_scan(repository_id: str, current_user: User, db: AsyncSession) -> dict:
    """Scan a repository. Also called by push webhooks and the scheduler, which have no HTTP request to rate limit."""
    # Get repository
    result = await db.execute(
        select(Repository).where(
            Repository.id == repository_id,
            Repository.user_id == current_user.id
        )
    )
    repository = result.scalar_one_or_none()
    if not repository:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Check tier limit for unique repos
    limits = get_user_limits(current_user.tier)
    max_repos = limits['max_repos']

    if max_repos != -1:  # -1 means unlimited
        # Check if user has already scanned this repo before
        existing_scan = await db.execute(
            select(Scan).where(
                Scan.user_id == current_user.id,
                Scan.repository_id == repository_id
            ).limit(1)
        )
        has_scanned_before = existing_scan.scalar_one_or_none() is not None

        if not has_scanned_before:
            # Count unique repos this user has scanned
            unique_repos_result = await db.execute(
                select(func.count(func.distinct(Scan.repository_id))).where(
                    Scan.user_id == current_user.id
                )
            )
            unique_repos_count = unique_repos_result.scalar() or 0

            if unique_repos_count >= max_repos:
                raise HTTPException(
                    status_code=403,
                    detail=f"Your {current_user.tier.capitalize()} plan allows scanning up to {max_repos} repositories. Upgrade to Pro or Ultimate for unlimited repos."
                )

    # Create scan
    scan = Scan(
        user_id=current_user.id,
        repository_id=repository_id,
        status="scanning"
    )
    db.add(scan)
    await db.commit()
    await db.refresh(scan)
    
    try:
        files_scanned = 0
        secrets_found = 0
        
        async with httpx.AsyncClient() as client:
            # Get repo tree
            tree_response = await client.get(
                f"https://api.github.com/repos/{repository.full_name}/git/trees/{repository.default_branch}?recursive=1",
                headers={
                    "Authorization": f"Bearer {current_user.github_token}",
                    "Accept": "application/vnd.github+json"
                }
            )
            
            if tree_response.status_code != 200:
                raise Exception(f"Failed to get repo tree: {tree_response.status_code}")
            
            tree_data = tree_response.json()
            
            for item in tree_data.get("tree", []):
                if item["type"] != "blob":
                    continue
                
                file_path = item["path"]
                
                # Skip check
                if SecretScanner.should_skip_file(file_path, item.get("size", 0)):
                    continue
                
                # Fetch file content
                content_response = await client.get(
                    f"https://api.github.com/repos/{repository.full_name}/contents/{file_path}",
                    headers={
                        "Authorization": f"Bearer {current_user.github_token}",
                        "Accept": "application/vnd.github+json"
                    }
                )
                
                if content_response.status_code != 200:
                    continue
                
                content_data = content_response.json()
                
                try:
                    if content_data.get("encoding") == "base64":
                        content = base64.b64decode(content_data["content"]).decode("utf-8", errors="ignore")
                    else:
                        content = content_data.get("content", "")
                except:
                    continue
                
                files_scanned += 1
                
                # Scan for secrets
                file_findings = SecretScanner.scan_content(content, file_path)
                for finding_data in file_findings:
                    finding = Finding(
                        scan_id=scan.id,
                        secret_type=finding_data['secret_type'],
                        file_path=finding_data['file_path'],
                        line_number=finding_data['line_number'],
                        masked_secret=finding_data['masked_secret'],
                        severity=finding_data['severity']
                    )
                    db.add(finding)
                    secrets_found += 1
        
        # Update scan
        scan.status = "completed"
        scan.files_scanned = files_scanned
        scan.secrets_found = secrets_found
        scan.completed_at = utc_now()
        
        await db.commit()
        
        # Send email if secrets found
        if secrets_found > 0 and current_user.email:
            severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0}
            findings_result = await db.execute(select(Finding).where(Finding.scan_id == scan.id))
            for f in findings_result.scalars().all():
                if f.severity in severity_counts:
                    severity_counts[f.severity] += 1
            
            await EmailService.send_alert_email(
                current_user.email,
                current_user.username,
                repository.full_name,
                secrets_found,
                scan.id,
                severity_counts
            )
        
        return {
            "scan_id": scan.id,
            "status": "completed",
            "files_scanned": files_scanned,
            "secrets_found": secrets_found
        }
        
    except Exception as e:
        scan.status = "failed"
        scan.error_message = str(e)
        scan.completed_at = utc_now()
        await db.commit()
        logger.error(f"Scan error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
