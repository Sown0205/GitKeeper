"""GitKeeper - GitHub Secret Scanner Backend"""
import sys
import os
from pathlib import Path

# Add backend directory to path for imports
sys.path.insert(0, str(Path(__file__).parent))

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request

from rate_limiter import limiter
import time
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi import Limiter
from slowapi.util import get_remote_address

from config.settings import CORS_ORIGINS
from models.database import engine, Base, async_session
from sqlalchemy import text

# Import all routers
from routes.auth import router as auth_router
from routes.repositories import router as repositories_router
from routes.scans import router as scans_router, scan_router
from routes.webhooks import router as webhooks_router, github_webhook_router
from routes.scheduled_scans import router as scheduled_scans_router
from routes.payment import router as payment_router, stripe_webhook_router
from routes.dashboard import router as dashboard_router, email_router

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Rate limiter imported from shared module (see backend/rate_limiter.py)
from rate_limiter import limiter

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    logger.info("Starting GitKeeper backend...")
    
    # Create database tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database tables created/verified")
    
    # Start scheduler for scheduled scans
    try:
        from services import scheduler as scheduler_service
        scheduler_service.start_scheduler()
        # Run one immediate check to pick up any missed schedules
        try:
            await scheduler_service.run_once()
        except Exception as e:
            logger.warning(f"Scheduler initial run failed: {e}")
        logger.info("Scheduler started")
    except Exception as e:
        logger.error(f"Failed to start scheduler: {e}")
    
    yield
    
    # Shutdown scheduler
    try:
        scheduler_service.stop_scheduler()
        logger.info("Scheduler stopped")
    except Exception as e:
        logger.error(f"Failed to stop scheduler: {e}")
    
    logger.info("Shutting down GitKeeper backend...")

# Create FastAPI app
app = FastAPI(
    title="GitKeeper API",
    description="GitHub Secret Scanner API",
    version="1.0.0",
    lifespan=lifespan
)

# Add rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if CORS_ORIGINS == "*" else CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Define 2 different health check endpoints for compatibility
# /api/health for Render health endpoint check (light service, no rate limiter)
# /api/system-check for Cron job service (UptimeRobot - heavier check process to keep backend & database alive)
@app.get("/api/health")
async def health_check(request: Request):
    return {"status": "ok"}

# Health check - allow HEAD & GET request for compatiblity
@app.get("/api/system-check") 
@app.head("/api/system-check") 
@limiter.limit("10/minute") # Set rate limit as this process is kinda heavy. Average time: 700ms -> 800ms
async def health_check(request: Request):
    start_time = time.time()
    db_ok = False
    try:
        async with async_session() as session:
            await session.execute(text("SELECT 1"))
        db_ok = True
    except Exception as e:
        logger.warning(f"Health DB check failed: {e}")

    duration = time.time() - start_time
    status = "healthy" if db_ok else "Unhealthy"
    return {
        "status": status,
        "service": "gitkeeper",
        "version": "1.0.0",
        "db": "ok" if db_ok else "error - database connection failed",
        "latency": f"{duration:.3f}s"
    }

# Enhanced logging middleware
# Process each request, calculate duration, and log details
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration = time.time() - start_time
    logger.info(
        f"{request.client.host} - {request.method} {request.url.path} "
        f"status={response.status_code} duration={duration:.2f}s"
    )

    return response


# Include all routers under /api prefix
app.include_router(auth_router, prefix="/api")
app.include_router(repositories_router, prefix="/api")
app.include_router(scans_router, prefix="/api")
app.include_router(scan_router, prefix="/api")  # /api/scan/{id}
app.include_router(webhooks_router, prefix="/api")
app.include_router(github_webhook_router, prefix="/api")  # /api/webhook/github
app.include_router(scheduled_scans_router, prefix="/api")
app.include_router(payment_router, prefix="/api")
app.include_router(stripe_webhook_router, prefix="/api")  # /api/stripe/webhook
app.include_router(dashboard_router, prefix="/api")
app.include_router(email_router, prefix="/api")  # /api/test-email

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
