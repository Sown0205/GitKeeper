# GitKeeper - GitHub Secret Scanner

A free, open-source **SaaS platform** designed to help developers automatically detect exposed secrets in GitHub repositories before they become security vulnerabilities.

Active website: [https://gitkeeper.vercel.app/](https://gitkeeper.vercel.app/)

## Background

In today's development workflows, accidental secret commits are a common but serious security threat. Developers might commit API keys, database credentials, or authentication tokens without realizing it. By the time these secrets are discovered, they may have already been exposed to the public internet. **GitKeeper** solves this by providing continuous secret scanning across your GitHub repositories with minimal setup.

## Problem Statement

- **Manual reviews are slow & unreliable** - Code reviews often miss secrets
- **Existing solutions are expensive** - Enterprise tools can cost thousands per year
- **Lack of real-time alerts** - Secrets need immediate detection and notification
- **No visibility into patterns** - Developers lack insight into what kinds of secrets are at risk

GitKeeper brings enterprise-grade secret detection to any developer, completely free and open-source.

## Features

- 🔍 **80+ Secret Detection Patterns** - AWS, GCP, Azure, Stripe, GitHub tokens, database credentials, API keys, and more
- 📧 **Email Alerts** - Get notified immediately when secrets are found
- 🪝 **GitHub Webhooks** - Auto-scan repositories on push events
- ⏰ **Scheduled Scans** - Daily, weekly, or monthly automated scanning
- 🔐 **GitHub OAuth integration** - Seamless authentication with Github - no passwords needed
- 📊 **Visual Dashboard** - Track scans, view findings, manage settings all in one place
- 🎨 **Cybersecurity Theme** - Dark mode with cyan accents for a modern, cyberpunk look

## Tech Stack

### Frontend
- **Yarn** - Package manager
- **React 19** - Modern UI library
- **Tailwind CSS** - Utility-first CSS framework
- **Radix UI** - Unstyled, accessible components
- **React Router** - Client-side routing
- **Axios** - HTTP client for API communication

### Backend
- **FastAPI** - High-performance Python web framework
- **Python 3.11** - Backend runtime
- **SQLAlchemy 2.0** - ORM for database operations (async support)
- **Uvicorn** - ASGI application server

### Database & Infrastructure
- **PostgreSQL** - Relational database (via Supabase)
- **APScheduler** - Job scheduling for automated scans

### Security & Authentication
- **GitHub OAuth** - Secure authentication with GitHub with no password handling
- **JWT** - Token-based authentication

### External Services
- **GitHub API** - Repository synchronization and webhook management
- **Google SMTP email service** - Email delivery for alerts
- **Stripe** (Test mode) - Payment processing for premium features (see more in [Technical Problems & Future Enhancements](#technical-problems--future-enhancements))
- **UptimeRobot** - Monitoring service for uptime and performance tracking

### CI/CD and Deployment
- **GitHub Actions** - Automated testing and deployment workflows
- **Docker & Docker Compose** - Containerization for easy local deployment
- **Vercel** - Hosting platform for the frontend application
- **Supabase** - Managed PostgreSQL database hosting
- **Render** - Hosting platform for the backend API

## Quick Start

### Prerequisites
- **Node.js 20+** and **yarn** (or **npm**) (for frontend - recommended using Yarn for this project as it is used by us in development)
- **Python 3.11+** and **pip** (for backend)
- **PostgreSQL database** (or a Supabase account for free hosting)
- **GitHub OAuth App** credentials (for GitHub authentication)

### Local Installation

#### 1. Clone the repository
```bash
git clone https://github.com/sown0205/GitKeeper.git
cd GitKeeper
```

#### 2. Set up environment variables
Create a `.env` file in each service directory (`backend/.env` and `frontend/.env`) with the following variables:
```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/gitkeeper

# JWT
JWT_SECRET=your-super-secret-key-change-this
JWT_ALGORITHM=HS256
JWT_EXPIRY_HOURS=24

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_REDIRECT_URI=http://localhost:3000/auth/callback

# Frontend
REACT_APP_API_URL=http://localhost:8001
FRONTEND_URL=http://localhost:3000
```

See `env.example` for a template and more details on each variable.

#### 3. Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the server
uvicorn server:app --reload
```

The backend will be available at `http://localhost:8000`  
API documentation: `http://localhost:8000/docs`

#### 4. Frontend Setup
```bash
cd frontend

# Install dependencies (we use yarn in this project, but npm will work too if you customize the package files accordingly)
yarn install

# Start the development server
yarn start
```

The frontend will be available at `http://localhost:3000`

## Docker Setup

We also supports local deployment with Docker & Docker Compose. To run GitKeeper using Docker Compose (recommended for deployment):

```bash
# In Project root (where docker-compose.yml is located)
docker compose up --build
```

This will start both the frontend and backend services. Access the app at `http://localhost:3000` (estimated startup time: 3-5 minutes on first run due to dependency installation and database setup)

**For detailed Docker setup instructions, environment configuration, and troubleshooting, refer to:**  
📖 [Local Deployment Guide](./docs/local_deploy_guide.md)

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                   GitKeeper Stack                     │
├─────────────────────────────────────────────────────┤
│                                                       │
│  ┌────────────────────────────────────────────┐    │
│  │         Frontend Layer (React)              │    │
│  │  - Dashboard, Scan Results, Settings       │    │
│  │  - GitHub OAuth Integration                │    │
│  │  - Real-time UI updates                    │    │
│  └────────────────────────────────────────────┘    │
│                       ↓                              │
│  ┌────────────────────────────────────────────┐    │
│  │      Backend Layer (FastAPI)               │    │
│  │  - Repository Management                   │    │
│  │  - Secret Scanning Engine                  │    │
│  │  - Webhook Handler                         │    │
│  │  - Scheduled Scan Processor                │    │
│  │  - Email Alert Service                     │    │
│  └────────────────────────────────────────────┘    │
│                       ↓                              │
│  ┌────────────────────────────────────────────┐    │
│  │      Data Layer (PostgreSQL)               │    │
│  │  - Users, Repositories, Scans              │    │
│  │  - Webhook Configs, Scheduled Scans        │    │
│  │  - Email Alerts Log                        │    │
│  └────────────────────────────────────────────┘    │
│                                                       │
│  ┌────────────────────────────────────────────┐    │
│  │      External Services                      │    │
│  │  - GitHub API (OAuth, Webhooks)            │    │
│  │  - Resend (Email Delivery)                 │    │
│  │  - APScheduler (Job Scheduling)            │    │
│  └────────────────────────────────────────────┘    │
│                                                       │
└─────────────────────────────────────────────────────┘
```

## How It Works

### 1. **Repository Scanning**
- Connect your GitHub account using OAuth
- Select repositories to scan
- GitKeeper downloads repository content and scans all files for exposed secrets

### 2. **Secret Detection Engine**
- Uses regex patterns (80+ patterns) to identify secrets
- Covers AWS, GCP, Azure, Stripe, databases, APIs, and more
- Smart filtering to reduce false positives
- Categorizes findings by severity (critical, high, medium, low)

### 3. **Real-time Alerts**
- Email notifications when secrets are detected
- Immediate alerts when push events trigger webhooks
- Grouped findings for easy review

### 4. **Automated Scanning**
- Set up scheduled scans (daily, weekly, monthly)
- GitHub webhooks trigger scans on push events
- View scan results and historical data in the dashboard

## API Endpoints

### Core Endpoints
- `GET /api/auth/github` - Get GitHub OAuth URL
- `GET /api/auth/github/callback` - OAuth callback
- `GET /api/repositories` - List repositories
- `POST /api/scan/{repo_id}` - Start a scan
- `GET /api/scans` - List all scans
- `GET /api/scans/{id}` - Get scan details

**Full API documentation available in the backend at:** `http://localhost:8000/docs`

## Advanced Features & Implementation Details

This project includes advanced features like:
- **Custom secret detection patterns** with severity classification
- **GitHub webhook signature verification** (HMAC-SHA256)
- **Asynchronous scheduled scanning** using APScheduler
- **Rate limiting** on all public endpoints
- **Input sanitization** to prevent injection attacks

For detailed technical documentation on how these features work, their implementation details, and code examples, refer to:

📖 [Technical Documentation](./docs/TECHNICAL.md)

## Project Structure

```
GitKeeper/
├── frontend/               # React SPA application
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── components/    # Reusable UI components
│   │   ├── hooks/         # Custom React hooks
│   │   └── lib/           # Utilities & API client
│   └── package.json
├── backend/               # FastAPI application
│   ├── routes/           # API endpoint handlers
│   ├── services/         # Business logic (scanning, scheduling, etc.)
│   ├── models/           # Database models & ORM
│   ├── config/           # Configuration management
│   └── requirements.txt
├── docs/                 # Documentation
│   ├── local_deploy_guide.md    # Deployment instructions
│   └── TECHNICAL.md             # Technical deep-dive
└── docker-compose.yml    # Multi-container orchestration
```

## Technical Problems & Future Enhancements

We also experience some technical challenges in development phase, including but not limited to:
- **False positives** - Sometimes the regex patterns may flag non-secret strings as secrets. We are working on improving the scanning engine accuracy and adding a feedback mechanism for users to mark false positives.
- **Performance** - We notice that scanning large repositories can take pretty long time. We are exploring ways to optimize the scanning process, such as parallel processing and caching results.
- **User management** - Our app purely supports solo devs project. We will plan to add team collaboration features
- **Live Payment proecssing** - We are using Stripe in test mode for now, as this project is still in development phase. If this project has a good reception and supports, we will consider adding live payment processing for premium features in the future.
- **Mobile responsiveness** - Currently our app, including the dashboard and UI, is designed for desktop use only. We will work on improving the mobile experience in future iterations.
- **UI enhancements** - We experience some UI freezing and bad repsonsiveness in user experience in some cases. We will work on improving the UI performance and responsiveness in future iterations.
- **Security hardening** - Our JWT implementation is pretty basic and not following best practices (2 phase authentication, refresh token, access token, store tokens in cookies, etc). We will work on improving the security of our authentication system in future iterations.

## Contributing

We welcome contributions! Whether you want to:
- Add new secret detection patterns
- Improve the UI/UX
- Report bugs or suggest features
- Contribute code improvements

Feel free to open an issue or submit a pull request. For larger changes, please open an issue first to discuss.

## License

MIT License - See LICENSE file for details

## About the Creator

**Created by:** [Sown0205 | Spryzen](https://sown0205.vercel.app/)

GitKeeper is built with ❤️ to help developers secure their code. It's open-source and completely free.

---

**Have questions?** Check out the [documentation](./docs/) folder for more detailed guides and technical information.
