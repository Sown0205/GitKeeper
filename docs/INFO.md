# GitKeeper - GitHub Secret Scanning SaaS

## Product Overview
GitKeeper is a free, open-source cybersecurity SaaS designed to help developers detect exposed secrets in GitHub repositories before they become security vulnerabilities.

**Created by:** [Sown0205 | Spryzen](https://sown0205.vercel.app/)

## Tech Stack
- **Frontend**: React + Tailwind CSS (Cybersecurity Theme)
- **Backend**: FastAPI (Python)
- **Database**: PostgreSQL (hosted on Supabase)
- **Authentication**: GitHub OAuth
- **Email**: Resend API
- **Scheduling**: APScheduler

## Features Implemented

### Core Features (MVP)
- ✅ GitHub OAuth Authentication
- ✅ Repository Syncing & Selection
- ✅ Secret Scanning Engine (80+ patterns)
- ✅ Dashboard & Scan Visualization
- ✅ Repository Detail Page
- ✅ Scan Detail Page with grouped findings

### Advanced Features
- ✅ **Email Alerts** - Automatic notifications via Resend when secrets are found
- ✅ **GitHub Webhooks** - Auto-scan repositories on push events
- ✅ **Scheduled Scans** - Daily, weekly, or monthly automated scans
- ✅ **Rate Limiting** - API protection against abuse (slowapi)
- ✅ **Input Sanitization** - Prevent injection attacks
- ✅ **Webhook Signature Verification** - HMAC-SHA256 verification

### UI Features
- ✅ **About Page** - Author info with collaboration request
- ✅ **Settings Page** - Manage webhooks, schedules, and test emails
- ✅ **Cybersecurity Theme** - Dark mode with cyan accents

## Secret Detection Patterns (80+)

### Cloud & Infrastructure
- AWS (Access Keys, Secret Keys, Session Tokens, MWS Keys)
- Google Cloud/GCP (API Keys, OAuth, Service Accounts)
- Azure (Storage Keys, Connection Strings, Client Secrets)
- Heroku, DigitalOcean, Vercel, Netlify, Cloudflare

### Databases
- MongoDB (URI, SRV connection strings)
- PostgreSQL (connection strings)
- MySQL (connection strings)
- Redis (URLs, connection strings)
- MSSQL (connection strings)
- JDBC/ODBC connections

### Payment & E-commerce
- Stripe (Live, Test, Restricted, Webhooks)
- PayPal, Square, Shopify

### AI Services
- OpenAI (API keys, Project keys)
- Anthropic (API keys)
- HuggingFace, Cohere

### Communication
- Slack, Discord, Telegram
- Twilio, SendGrid, Mailgun, Mailchimp

### Version Control & DevOps
- GitHub (PAT, OAuth, App tokens)
- NPM tokens, Docker auth

### Authentication & Security
- JWT tokens, Bearer tokens, Basic Auth
- Private Keys (RSA, DSA, EC, OpenSSH, PGP)
- Encryption keys

## API Endpoints

### Authentication
- `GET /api/auth/github` - Get GitHub OAuth URL (rate limited)
- `GET /api/auth/github/callback` - OAuth callback handler
- `GET /api/auth/me` - Get current user info

### Repositories
- `GET /api/repositories` - List user's repositories
- `GET /api/repositories/{id}` - Get repository details
- `POST /api/repositories/sync` - Sync from GitHub
- `POST /api/repositories/select` - Select repos for scanning

### Scanning
- `POST /api/scan/{repository_id}` - Start a scan
- `GET /api/scans` - List all scans
- `GET /api/scans/{id}` - Get scan details
- `GET /api/scans/{id}/details` - Get detailed scan with grouped findings
- `DELETE /api/scans/{id}` - Delete a scan

### Webhooks (NEW)
- `POST /api/webhooks/setup` - Setup GitHub webhook (rate limited)
- `GET /api/webhooks` - List webhooks
- `DELETE /api/webhooks/{id}` - Delete a webhook
- `POST /api/webhooks/github` - GitHub webhook handler (receives push events)

### Scheduled Scans (NEW)
- `POST /api/scheduled-scans` - Create scheduled scan (rate limited)
- `GET /api/scheduled-scans` - List scheduled scans
- `DELETE /api/scheduled-scans/{id}` - Delete scheduled scan

### Email (NEW)
- `POST /api/test-email` - Send test email alert (rate limited)

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics

## Frontend Routes
- `/` - Landing page
- `/about-public` - Public about page
- `/auth/callback` - OAuth callback
- `/dashboard` - Main dashboard (protected)
- `/repository/:repoId` - Repository detail (protected)
- `/scan/:scanId` - Scan detail (protected)
- `/settings` - Settings page (protected)
- `/about` - About page (protected)

## Security Features

### Rate Limiting
- Auth endpoints: 10 requests/minute
- Webhook setup: 5 requests/minute
- Scheduled scan creation: 10 requests/minute
- Test email: 3 requests/minute

### Input Sanitization
- All string inputs sanitized for XSS prevention
- Maximum length limits enforced

### Webhook Verification
- HMAC-SHA256 signature verification for GitHub webhooks

## Environment Variables
```
# PostgreSQL (Supabase)
DATABASE_URL=postgresql://...

# GitHub OAuth
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_REDIRECT_URI=.../api/auth/github/callback

# JWT
JWT_SECRET=...
JWT_ALGORITHM=HS256
JWT_EXPIRY_HOURS=24

# Resend Email
RESEND_API_KEY=...
RESEND_FROM_EMAIL=GitKeeper <onboarding@resend.dev>

# CORS
CORS_ORIGINS=*
```

## Database Schema

### New Tables
- **webhooks** - Stores GitHub webhook configurations
- **scheduled_scans** - Stores scheduled scan configurations
- **email_alerts** - Logs sent email alerts

## Author & Collaboration

**Created by:** Sown0205 | Spryzen
**Portfolio:** https://sown0205.vercel.app/

Open for collaboration! Interested in:
- Contributing new secret detection patterns
- Improving UI/UX
- Adding new features
- Bug reports and security issues

## License
MIT
