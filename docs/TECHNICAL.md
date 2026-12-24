# GitKeeper Technical Documentation

This document provides deep technical details about GitKeeper's core features, including the secret scanning engine, webhook implementation, scheduled scanning system, and advanced security features.

## Table of Contents

1. [Secret Scanning Engine](#secret-scanning-engine)
2. [Webhook Integration](#webhook-integration)
3. [Scheduled Scans](#scheduled-scans)
4. [Database Schema](#database-schema)
5. [Security Features](#security-features)
6. [Rate Limiting](#rate-limiting)
7. [Architecture Patterns](#architecture-patterns)


## Secret Scanning Engine

### Overview

The secret scanning engine is the core component that detects exposed credentials in repository files. It uses a comprehensive set of regex patterns covering 80+ types of secrets including cloud provider credentials, API keys, database connection strings, and more.

**File:** `backend/services/scanner.py`

### Pattern Matching Strategy

#### Pattern Definition Structure

Each secret pattern is defined as a dictionary with metadata:

```python
SECRET_PATTERNS = {
    'aws_access_key': {
        'pattern': r'AKIA[0-9A-Z]{16}',
        'severity': 'critical',
        'description': 'AWS Access Key ID'
    },
    'github_pat': {
        'pattern': r'ghp_[A-Za-z0-9_]{36,}',
        'severity': 'critical',
        'description': 'GitHub Personal Access Token'
    },
    'stripe_live_secret': {
        'pattern': r'sk_live_[0-9a-zA-Z]{24,}',
        'severity': 'critical',
        'description': 'Stripe Live Secret Key'
    },
    # ... 77+ more patterns
}
```

#### Severity Levels

- **Critical** - Immediate threat, must be revoked
  - AWS keys, GitHub tokens, Stripe live keys, database credentials
- **High** - Significant risk
  - Google API keys, Slack tokens, Twilio SIDs
- **Medium** - Moderate risk
  - Stripe test keys, SendGrid keys
- **Low** - Minor risk
  - Some API endpoints, public keys

### Scanning Process

The scanning process follows these steps:

1. **Repository Download** - Clone/download repository from GitHub
2. **File Filtering** - Skip unnecessary files and directories
3. **Pattern Matching** - Apply regex patterns to file content
4. **Deduplication** - Remove duplicate findings
5. **Severity Classification** - Assign severity to each finding
6. **Database Storage** - Save results to PostgreSQL

#### File & Directory Filtering

```python
SKIP_DIRECTORIES = {
    'node_modules', '.git', 'vendor', 'venv', '.venv',
    '__pycache__', '.pytest_cache', '.mypy_cache',
    'dist', 'build', '.next', 'coverage'
}

SKIP_EXTENSIONS = {
    '.png', '.jpg', '.gif', '.mp3', '.mp4', '.zip',
    '.exe', '.dll', '.pyc', '.min.js', '.lock'
}

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB limit
```

This prevents waste of resources on binary files, dependencies, and cache directories.

### Pattern Coverage

**Covered Secret Types:**

| Category | Examples |
|----------|----------|
| **Cloud Providers** | AWS (keys, tokens), GCP (API keys, service accounts), Azure (keys, connection strings) |
| **Databases** | MongoDB, PostgreSQL, MySQL, Redis, MSSQL connection strings |
| **APIs & Services** | Stripe, PayPal, OpenAI, GitHub, Slack, Discord, Twilio, SendGrid |
| **Authentication** | JWT tokens, Bearer tokens, Private keys (RSA, DSA, EC) |
| **Infrastructure** | Heroku, DigitalOcean, Vercel, Netlify, Cloudflare tokens |

### Code Example: Full Scan Operation

```python
async def scan_repository(repo_id: str, user: User) -> ScanResult:
    """
    Performs a complete security scan on a repository.
    
    1. Fetches repository content from GitHub
    2. Iterates through files, applying secret patterns
    3. Groups and categorizes findings
    4. Stores results in database
    """
    
    # Get user's GitHub token for API access
    github_client = GitHubAPI(user.github_token)
    
    # Download repository contents
    repo_files = await github_client.get_repository_files(repo_id)
    
    findings = []
    
    # Process each file
    for file_path, content in repo_files:
        # Skip based on filters
        if should_skip_file(file_path):
            continue
            
        # Check each pattern against file content
        for pattern_name, pattern_config in SECRET_PATTERNS.items():
            matches = re.finditer(
                pattern_config['pattern'],
                content,
                re.MULTILINE | re.IGNORECASE
            )
            
            for match in matches:
                line_number = content[:match.start()].count('\n') + 1
                
                findings.append({
                    'type': pattern_name,
                    'file': file_path,
                    'line': line_number,
                    'severity': pattern_config['severity'],
                    'description': pattern_config['description'],
                    'matched_value': mask_secret(match.group(0))
                })
    
    # Store scan results
    scan_record = Scan(
        user_id=user.id,
        repository_id=repo_id,
        findings_count=len(findings),
        critical_count=sum(1 for f in findings if f['severity'] == 'critical'),
        // other metadata
    )
    
    return scan_record
```


## Webhook Integration

### Overview

GitHub webhooks enable real-time secret scanning. When code is pushed to a monitored repository, GitHub sends an event to GitKeeper, which immediately triggers a scan on the push.

**Files:**
- `backend/routes/webhooks.py` - Webhook setup and event handling
- `backend/models/webhook.py` - Webhook storage model

### Webhook Setup Flow

```
User requests webhook setup
    ↓
Server creates webhook secret (using secrets.token_hex(20))
    ↓
Server calls GitHub API to register webhook
    ↓
GitHub sends confirmation
    ↓
Server stores webhook config in database with secret & GitHub webhook ID
    ↓
User can now receive push events
```

### Webhook Creation - Code Example

```python
@router.post("/setup")
async def setup_webhook(
    request: WebhookRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Creates a GitHub webhook for the specified repository.
    
    Steps:
    1. Validate repository ownership
    2. Generate webhook secret
    3. Register webhook with GitHub API
    4. Store webhook config in database
    """
    
    # Validate repository exists and belongs to user
    repository = await db.execute(
        select(Repository).where(
            Repository.id == request.repository_id,
            Repository.user_id == current_user.id
        )
    )
    
    if not repository.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Repository not found")
    
    # Generate secure webhook secret
    webhook_secret = secrets.token_hex(20)  # 40-character hex string
    
    # Build webhook URL
    webhook_url = f"{WEBHOOK_BASE_URL}/api/webhook/github"
    
    # Register with GitHub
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
                "events": ["push"],  # Only listen to push events
                "config": {
                    "url": webhook_url,
                    "content_type": "json",
                    "secret": webhook_secret,  # GitHub will use this to sign events
                    "insecure_ssl": "0"
                }
            }
        )
    
    # Store webhook in database
    webhook = Webhook(
        user_id=current_user.id,
        repository_id=request.repository_id,
        github_webhook_id=response.json()["id"],
        secret=webhook_secret,
        active=True
    )
    db.add(webhook)
    await db.commit()
    
    return {"message": "Webhook created", "webhook_id": webhook.id}
```

### Webhook Event Verification

**HMAC-SHA256 Signature Verification**

When GitHub sends a webhook event, it includes an `X-Hub-Signature-256` header containing an HMAC-SHA256 signature. This ensures the event came from GitHub and wasn't tampered with.

```python
def verify_github_signature(payload: bytes, signature: str, secret: str) -> bool:
    """
    Verifies GitHub webhook signature using HMAC-SHA256.
    
    GitHub calculates: X-Hub-Signature-256 = sha256=<hex_digest>
    where hex_digest = HMAC-SHA256(secret, payload)
    
    We perform the same calculation and compare using timing-safe comparison
    to prevent timing attacks.
    """
    if not signature:
        return False
    
    try:
        # Parse the signature header
        sha_name, signature_hash = signature.split('=')
        
        # Ensure it's SHA256
        if sha_name != 'sha256':
            return False
        
        # Calculate HMAC
        mac = hmac.new(
            secret.encode(),
            msg=payload,
            digestmod=hashlib.sha256
        )
        
        # Compare using constant-time comparison to prevent timing attacks
        return hmac.compare_digest(
            mac.hexdigest(),
            signature_hash
        )
    except Exception:
        return False
```

### GitHub Webhook Event Handler

```python
@github_webhook_router.post("")
async def handle_github_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """
    Receives GitHub push events and triggers security scans.
    
    Flow:
    1. Verify webhook signature
    2. Parse push event
    3. Find webhook config
    4. Trigger scan in background
    """
    
    # Get the request body and signature
    body = await request.body()
    signature = request.headers.get("X-Hub-Signature-256", "")
    
    # Verify the webhook came from GitHub
    if not verify_github_signature(
        body,
        signature,
        webhook.secret
    ):
        raise HTTPException(status_code=401, detail="Invalid signature")
    
    # Parse JSON payload
    payload = json.loads(body)
    
    # Extract push event details
    repo_full_name = payload["repository"]["full_name"]
    pushed_commits = payload["commits"]
    
    # Find webhook and repository
    webhook = await db.execute(
        select(Webhook).where(Webhook.github_webhook_id == payload["hook_id"])
    )
    
    # Trigger scan asynchronously
    background_tasks.add_task(
        trigger_scan,
        webhook.repository_id,
        webhook.user_id
    )
    
    return {"status": "received"}
```

### Webhook Data Model

```python
class Webhook(Base):
    __tablename__ = 'webhooks'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey('users.id'))
    repository_id: Mapped[str] = mapped_column(String(36), ForeignKey('repositories.id'))
    github_webhook_id: Mapped[Optional[str]] = mapped_column(String(50))  # GitHub's webhook ID
    secret: Mapped[str] = mapped_column(String(100))  # HMAC secret
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
```


## Scheduled Scans

### Overview

Scheduled scans enable automated, recurring security checks. Users can configure daily, weekly, or monthly scans for their repositories.

**Files:**
- `backend/routes/scheduled_scans.py` - API endpoints
- `backend/services/scheduler.py` - Job scheduling using APScheduler
- `backend/models/scheduled_scan.py` - Data model

### Scheduling Strategy

**Technology:** [APScheduler](https://apscheduler.readthedocs.io/) - Advanced Python Scheduler

APScheduler runs as an async background task within the FastAPI application. Every minute, it checks for due schedules and runs them.

```python
async def _process_scheduled_scans():
    """
    Periodically called (every 1 minute) to:
    1. Find all active scheduled scans
    2. Check if any are due to run
    3. Execute due scans
    4. Update next run time
    """
    
    async with async_session() as session:
        # Find all due scheduled scans
        result = await session.execute(
            select(ScheduledScan).where(
                ScheduledScan.active == True,
                ScheduledScan.next_run <= utc_now()
            )
        )
        schedules = result.scalars().all()
        
        for schedule in schedules:
            try:
                # Trigger the scan
                await start_scan(
                    schedule.repository_id,
                    current_user=user,
                    db=session
                )
                
                # Update schedule timing
                schedule.last_run = utc_now()
                schedule.next_run = calculate_next_run(
                    schedule.schedule_type,
                    schedule.schedule_hour,
                    schedule.schedule_day
                )
                
                await session.commit()
                
            except Exception as e:
                logger.error(f"Scheduled scan failed: {e}")
                await session.rollback()
```

### Next Run Calculation

The algorithm calculates when the next scan should run based on the schedule type:

```python
def calculate_next_run(
    schedule_type: str,
    schedule_hour: int,
    schedule_day: Optional[int] = None
) -> datetime:
    """
    Calculate next scheduled run time.
    
    Parameters:
        schedule_type: 'daily', 'weekly', or 'monthly'
        schedule_hour: 0-23 (UTC hour to run)
        schedule_day: 0-6 for weekly (weekday), 1-31 for monthly (day of month)
    """
    now = utc_now()
    
    if schedule_type == 'daily':
        # Set to specific hour today; if passed, move to tomorrow
        next_run = now.replace(hour=schedule_hour, minute=0, second=0)
        if next_run <= now:
            next_run += timedelta(days=1)
    
    elif schedule_type == 'weekly':
        # Find next occurrence of specified day of week
        days_ahead = (schedule_day) - now.weekday()
        if days_ahead <= 0:
            days_ahead += 7
        next_run = now + timedelta(days=days_ahead)
        next_run = next_run.replace(hour=schedule_hour, minute=0, second=0)
    
    else:  # monthly
        # Run on specified day of month at specified hour
        next_run = now.replace(day=schedule_day, hour=schedule_hour, minute=0, second=0)
        if next_run <= now:
            # Move to next month
            if now.month == 12:
                next_run = next_run.replace(year=now.year + 1, month=1)
            else:
                next_run = next_run.replace(month=now.month + 1)
    
    return next_run
```

### Creating a Scheduled Scan

```python
@router.post("")
async def create_scheduled_scan(
    request: ScheduleScanRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Creates a new scheduled scan.
    
    Parameters:
        repository_id: Target repository
        schedule_type: 'daily', 'weekly', or 'monthly'
        schedule_hour: 0-23 (UTC hour)
        schedule_day: For weekly (0=Monday, 6=Sunday) or monthly (1-31)
    """
    
    # Validate repository ownership
    result = await db.execute(
        select(Repository).where(
            Repository.id == request.repository_id,
            Repository.user_id == current_user.id
        )
    )
    
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Repository not found")
    
    # Calculate first run time
    next_run = calculate_next_run(
        request.schedule_type,
        request.schedule_hour,
        request.schedule_day
    )
    
    # Store in database
    schedule = ScheduledScan(
        user_id=current_user.id,
        repository_id=request.repository_id,
        schedule_type=request.schedule_type,
        schedule_hour=request.schedule_hour,
        schedule_day=request.schedule_day,
        next_run=next_run,
        active=True
    )
    
    db.add(schedule)
    await db.commit()
    
    return {
        "id": schedule.id,
        "repository_id": schedule.repository_id,
        "schedule_type": schedule.schedule_type,
        "next_run": schedule.next_run
    }
```

### Application Startup Scheduler

The scheduler starts when the FastAPI application boots and immediately runs a check for any missed schedules:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup and shutdown"""
    
    logger.info("Starting GitKeeper backend...")
    
    # Create database tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    # Start scheduler
    try:
        from services import scheduler as scheduler_service
        scheduler_service.start_scheduler()
        
        # Run one immediate check for any missed schedules
        await scheduler_service.run_once()
        
        logger.info("Scheduler started")
    except Exception as e:
        logger.error(f"Scheduler startup failed: {e}")
    
    yield  # Application runs here
    
    # Shutdown
    try:
        scheduler_service.stop_scheduler()
        logger.info("Scheduler stopped")
    except Exception as e:
        logger.error(f"Scheduler shutdown failed: {e}")
```


## Database Schema

### Core Tables

#### users
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    github_username VARCHAR(255) UNIQUE NOT NULL,
    github_user_id INTEGER NOT NULL,
    github_token VARCHAR(255) NOT NULL,  -- OAuth access token
    email VARCHAR(255),
    avatar_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### repositories
```sql
CREATE TABLE repositories (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    github_repo_id INTEGER NOT NULL,
    full_name VARCHAR(500) NOT NULL,  -- owner/repo
    description TEXT,
    url VARCHAR(500),
    synced_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, github_repo_id)
);
```

#### scans
```sql
CREATE TABLE scans (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    repository_id UUID REFERENCES repositories(id),
    findings_count INTEGER DEFAULT 0,
    critical_count INTEGER DEFAULT 0,
    high_count INTEGER DEFAULT 0,
    medium_count INTEGER DEFAULT 0,
    scan_status VARCHAR(20),  -- scanning, completed, incomplete, failed
    scan_duration_seconds INTEGER,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### scan_findings
```sql
CREATE TABLE scan_findings (
    id UUID PRIMARY KEY,
    scan_id UUID REFERENCES scans(id),
    finding_type VARCHAR(100),  -- e.g., 'github_pat', 'aws_access_key'
    file_path VARCHAR(500),
    line_number INTEGER,
    severity VARCHAR(20),  -- critical, high, medium, low
    description TEXT,
    matched_value VARCHAR(500),  -- masked secret value
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### webhooks
```sql
CREATE TABLE webhooks (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    repository_id UUID REFERENCES repositories(id),
    github_webhook_id VARCHAR(50),
    secret VARCHAR(100),  -- HMAC secret for signature verification
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(repository_id)
);
```

#### scheduled_scans
```sql
CREATE TABLE scheduled_scans (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    repository_id UUID REFERENCES repositories(id),
    schedule_type VARCHAR(20),  -- daily, weekly, monthly
    schedule_hour INTEGER,  -- 0-23 (UTC)
    schedule_day INTEGER,  -- for weekly: 0-6, for monthly: 1-31
    last_run TIMESTAMP,
    next_run TIMESTAMP NOT NULL,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### email_alerts
```sql
CREATE TABLE email_alerts (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    scan_id UUID REFERENCES scans(id),
    recipient_email VARCHAR(255),
    sent_at TIMESTAMP DEFAULT NOW(),
    status VARCHAR(20),  -- sent, failed
    error_message TEXT
);
```


## Security Features

### 1. JWT Authentication

All protected endpoints require a valid JWT token in the `Authorization` header:

```python
Authorization: Bearer <jwt_token>
```

**JWT Payload:**
```python
{
    "sub": "user_id",  # Subject (user ID)
    "iat": 1234567890,  # Issued at
    "exp": 1234571490   # Expiration (24 hours default)
}
```

**Token Generation:**
```python
def create_access_token(user_id: str, expires_delta: timedelta = None):
    payload = {
        "sub": user_id,
        "exp": datetime.utcnow() + (expires_delta or timedelta(hours=24))
    }
    encoded = jwt.encode(
        payload,
        JWT_SECRET,
        algorithm=JWT_ALGORITHM
    )
    return encoded
```

### 2. Input Sanitization

All string inputs are sanitized to prevent XSS attacks:

```python
def sanitize_input(value: str) -> str:
    """Remove potentially dangerous characters"""
    import html
    return html.escape(value.strip())[:500]  # Max 500 chars
```

### 3. CORS Configuration

Cross-Origin Resource Sharing is configured to only allow same-origin requests in production:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,  # ["http://localhost:3000"] for dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)
```

### 4. GitHub OAuth Security

GitKeeper uses GitHub OAuth 2.0 with PKCE (Proof Key for Code Exchange) for secure authentication:

- No passwords are stored
- GitHub tokens are encrypted before storage
- Tokens are refreshed on each login
- Redirect URI is validated


## Rate Limiting

Rate limiting is implemented using `slowapi` to protect against abuse.

### Rate Limit Configuration

```python
limiter = Limiter(key_func=get_remote_address)

# Applied to endpoints
@router.get("/github")
@limiter.limit("10/minute")
async def get_github_auth_url(request: Request):
    """10 requests per minute"""
    pass

@router.post("/webhooks/setup")
@limiter.limit("5/minute")
async def setup_webhook(request: WebhookRequest):
    """5 requests per minute"""
    pass

@router.post("/scheduled-scans")
@limiter.limit("10/minute")
async def create_scheduled_scan(request: ScheduleScanRequest):
    """10 requests per minute"""
    pass

@router.post("/test-email")
@limiter.limit("3/minute")
async def test_email(request: Request):
    """3 requests per minute"""
    pass
```

### Rate Limit Response

When rate limit is exceeded:

```json
{
    "detail": "429 Too Many Requests"
}
```

Headers included:
```
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 0
X-RateLimit-Reset: <unix_timestamp>
```


## Architecture Patterns

### Async/Await Pattern

All database and I/O operations use async/await for non-blocking execution:

```python
async def get_repositories(user_id: str, db: AsyncSession):
    result = await db.execute(
        select(Repository).where(Repository.user_id == user_id)
    )
    return result.scalars().all()
```

### Dependency Injection

FastAPI's dependency injection is used for clean, testable code:

```python
async def get_db() -> AsyncSession:
    async with async_session() as session:
        yield session
        await session.close()

async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db)
) -> User:
    # Verify JWT and return user
    pass

@router.get("/me")
async def get_user_info(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    return current_user
```

### Background Tasks

Expensive operations like scanning are run in the background:

```python
@router.post("/scan/{repository_id}")
async def trigger_scan(
    repository_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    # Add task to background queue
    background_tasks.add_task(
        perform_scan,
        repository_id,
        current_user.id
    )
    
    return {"status": "Scan queued"}
```

### Error Handling

Consistent error responses with proper HTTP status codes:

```python
from fastapi import HTTPException

if not repository:
    raise HTTPException(
        status_code=404,
        detail="Repository not found"
    )

if not allowed:
    raise HTTPException(
        status_code=403,
        detail="Access denied"
    )

if error:
    raise HTTPException(
        status_code=500,
        detail="Internal server error"
    )
```

## Performance Considerations

### Database Optimization
- Connection pooling with asyncpg
- Indexed columns: `user_id`, `repository_id`, `active`
- Batch operations for large inserts

### File Processing
- Skip large files (>5MB)
- Skip binary and compiled files
- Regex compilation cached in memory

### API Optimization
- Pagination for list endpoints
- Response compression (gzip)
- Connection keep-alive


## Monitoring & Logging

All operations are logged for debugging and monitoring:

```python
import logging

logger = logging.getLogger(__name__)

logger.info("Scan started for repository_id")
logger.error(f"Scan failed: {error}")
logger.warning("Webhook verification failed")
```

Logs include:
- timestamp
- log level (INFO, ERROR, WARNING)
- module/function name
- descriptive message


## Testing

The project includes unit tests for critical functionality:

**File:** `backend/tests/test_api_unittest.py`

Example test:
```python
def test_verify_github_signature():
    """Test webhook signature verification"""
    payload = b'test_payload'
    secret = 'test_secret'
    
    mac = hmac.new(secret.encode(), msg=payload, digestmod=hashlib.sha256)
    signature = f"sha256={mac.hexdigest()}"
    
    assert verify_github_signature(payload, signature, secret) == True
```


## Future Enhancements

- Custom regex pattern creation
- Slack/Discord notifications
- Advanced filtering and search
- Multi-repository batch operations
- ML-based false positive reduction
- Enterprise SSO integration

