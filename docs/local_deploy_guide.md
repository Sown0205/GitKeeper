# GitKeeper Local Deployment Guide

This guide walks you through deploying the entire GitKeeper application locally using Docker and Docker Compose.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Start](#quick-start)
3. [Architecture Overview](#architecture-overview)
4. [Configuration](#configuration)
5. [Running the Application](#running-the-application)
6. [Accessing the Application](#accessing-the-application)
7. [Troubleshooting](#troubleshooting)
8. [Stopping the Application](#stopping-the-application)
9. [Additional Commands](#additional-commands)


## Prerequisites

Before deploying GitKeeper locally, ensure you have the following installed:

### Required Software

1. **Docker** (version 20.10 or higher)
   - Installation: https://docs.docker.com/get-docker/
   - Verify: `docker --version`

2. **Docker Compose** (version 2.0 or higher)
   - Usually bundled with Docker Desktop
   - Verify: `docker compose --version`

3. **Git** (for cloning the repository)
   - Verify: `git --version`

### System Requirements

- **RAM**: Minimum 4GB (8GB recommended)
- **Disk Space**: Minimum 5GB
- **Network**: Both services bind to localhost ports

### Ports Required

Ensure the following ports are available on your machine:
- `3000` - Frontend (React application)
- `8001` - Backend (FastAPI server)

Check port availability:
```bash
# Windows (PowerShell)
netstat -ano | findstr :3000
netstat -ano | findstr :8001

# macOS/Linux
lsof -i :3000
lsof -i :8001
```


## Quick Start

The fastest way to get GitKeeper running locally:

```bash
# 1. Navigate to the project root directory
cd GitKeeper-main

# 2. Create environment configuration (see Configuration section)
# Create a .env file with necessary variables

# 3. Build and start all services
docker compose up --build

# 4. Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:8001
# Backend Docs: http://localhost:8001/docs
```


## Architecture Overview

The Docker setup consists of two main services working together:

### Service Architecture

```
┌─────────────────────────────────────────────────┐
│         Docker Compose Network                   │
│                                                   │
│  ┌─────────────────┐        ┌────────────────┐ │
│  │    Frontend     │        │    Backend     │ │
│  │  (Port 3000)    │───────▶│  (Port 8001)   │ │
│  │                 │        │                │ │
│  │  - Node 20      │        │  - Python 3.11 │ │
│  │  - React        │        │  - FastAPI     │ │
│  │  - nginx        │        │  - Uvicorn     │ │
│  │  - Build: ~200MB│        │  - Build: ~500MB│
│  └─────────────────┘        └────────────────┘ │
│                                                   │
└─────────────────────────────────────────────────┘

Communication: Frontend proxies API requests to Backend via nginx
```

### Image Details

#### Backend Image
- **Base Image**: `python:3.11-slim` (~150MB)
- **Size**: ~500MB (with dependencies)
- **Port**: 8001
- **Framework**: FastAPI + Uvicorn
- **Features**: Health checks enabled, auto-restart on failure

#### Frontend Image
- **Builder Stage**: `node:20-alpine` (for building)
- **Serve Stage**: `nginx:alpine` (~40MB)
- **Final Size**: ~200MB
- **Port**: 3000
- **Framework**: React + Nginx (optimized static serving)
- **Features**: API proxy to backend, health checks, compression


## Configuration

### Environment Variables

Create a `.env` file in the project root directory with the following variables:

#### Essential Variables (Required)

```bash
# Database Configuration
# REQUIRED: PostgreSQL database URL (e.g., Supabase)
# Format: postgresql://user:password@host:port/database
# Example: postgresql://postgres.xxxxxx:xxxxxx@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres
DATABASE_URL=your_postgresql_connection_string

# JWT Configuration
JWT_SECRET=your-super-secret-key-change-this-in-production
JWT_ALGORITHM=HS256
JWT_EXPIRY_HOURS=24

# Frontend Configuration
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=*

# API Configuration
REACT_APP_API_URL=http://localhost:8001
```

**Notes on Configuration**:
- `DATABASE_URL` is **REQUIRED** - The application connects to a remote PostgreSQL database (e.g., Supabase)
- `JWT_SECRET` is **REQUIRED** - Used for authentication tokens
- Other variables have sensible defaults for local development

#### Optional: GitHub OAuth Integration

To enable GitHub login, add these variables to `.env`:

```bash
# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_REDIRECT_URI=http://localhost:3000/auth/callback

# Webhook Configuration (for receiving GitHub events)
WEBHOOK_BASE_URL=http://localhost:8001
```

#### Optional: Email Configuration

For email alerts functionality:

```bash
# Gmail SMTP (using App Passwords)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_FROM_NAME=GitKeeper
```

#### Optional: Stripe Payment Integration

For payment feature testing:

```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_your_test_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_test_key
STRIPE_WEBHOOK_SECRET=whsec_test_your_test_secret
```

### Configuration File Location

```
GitKeeper-main/
├── .env                    ← Create this file (not tracked by git)
├── docker-compose.yml      ← Main orchestration file
├── backend/
│   ├── Dockerfile         ← Backend image definition
│   └── requirements.txt    ← Python dependencies
└── frontend/
    ├── Dockerfile         ← Frontend image definition
    ├── nginx.conf         ← Nginx configuration
    └── package.json       ← Node dependencies
```


## Running the Application

### Build and Start (Fresh Installation)

```bash
# From project root directory
docker compose up --build

# Output will show:
# - gitkeeper-backend: Building image...
# - gitkeeper-frontend: Building image...
# - Both services starting and becoming healthy
```

### Start Without Rebuilding

```bash
# If images already built
docker compose up

# Press Ctrl+C to stop services gracefully
```

### Run in Background

```bash
# Start services in detached mode
docker compose up -d --build

# View logs anytime with:
docker compose logs -f

# View specific service logs:
docker compose logs -f backend
docker compose logs -f frontend
```

### Development Mode with Live Reload

For development with live code changes:

```bash
# Standard start - code changes reflected in containers
docker compose up

# Edit files in your IDE, changes are mounted and applied automatically
```

The setup uses volume mounts:
- Backend changes are reflected immediately
- Frontend requires rebuild for some changes (handled by craco during development)


## Accessing the Application

### Frontend Application

**URL**: http://localhost:3000

Features:
- Full React application UI
- Real-time dashboard
- Repository management
- Scan results visualization
- Payment/subscription interface
- Settings page

### Backend API

**REST API Endpoint**: http://localhost:8001/api

**API Documentation**: http://localhost:8001/docs

Features:
- Interactive Swagger UI
- All API endpoints documented
- Request/response examples
- Authentication testing interface

### Health Checks

Both services have health check endpoints:

```bash
# Backend health
curl http://localhost:8001/api/health

# Response:
# {"status":"healthy","service":"gitkeeper","version":"1.0.0"}

# Frontend health
curl http://localhost:3000/health

# Response:
# healthy
```

### Verify Services Are Running

```bash
# Check running containers
docker compose ps

# Output shows status of both services:
# NAME                  STATUS                    PORTS
# gitkeeper-backend     Up (healthy)              0.0.0.0:8001->8001/tcp
# gitkeeper-frontend    Up (healthy)              0.0.0.0:3000->3000/tcp
```

## Special Notes

This web application is using a Github webhook for some features. When running locally, ensure that your webhook url is accessible from the internet using a tool like [ngrok](https://ngrok.com/) to expose your localhost.

**How to use ngrok:**

1. Download and install ngrok from https://ngrok.com/download
2. Verify installation: `ngrok` --version
3. Start ngrok to expose port 8001:

    ```bash
   ngrok http 8001
    ```
4. Note the generated public URL (e.g., `https://abcd1234.ngrok.io`)
5. Update `.env.development`:

    ```bash
   WEBHOOK_BASE_URL=https://abcd1234.ngrok.io
    ```


## Troubleshooting

### Common Issues and Solutions

#### Issue: Port Already in Use

**Error**: `Error response from daemon: Ports are not available: address already in use`

**Solution**:
```bash
# Find process using the port
# Windows (PowerShell)
Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess

# Kill the process or use different ports in docker-compose.yml
```

#### Issue: Image Build Fails

**Error**: `docker-compose build fails with package conflicts`

**Solution**:
```bash
# Clean up and rebuild from scratch
docker compose down
docker system prune -a --volumes
docker compose up --build
```

#### Issue: Backend Won't Start

**Error**: `gitkeeper-backend exited with code 1`

**Check logs**:
```bash
docker compose logs backend

# Common issues:
# - Missing DATABASE_URL in .env
# - Port 8001 already in use
# - Invalid JWT_SECRET configuration
```

**Solution**:
```bash
# Verify .env file exists and has proper values
cat .env

# Check environment variables passed correctly
docker compose config | grep -A 20 "backend:"

# Restart the service
docker compose restart backend
```

#### Issue: Frontend Shows Network Error

**Error**: `API request fails or blank page appears`

**Solution**:
```bash
# Verify backend is running and healthy
docker compose ps
docker compose logs backend

# Check nginx proxy configuration is correct
docker compose logs frontend

# Ensure REACT_APP_API_URL is set correctly
# Default is http://localhost:8001
```

#### Issue: Changes Not Reflected (Development)

**Solution**:
```bash
# For Python backend:
docker compose restart backend

# For React frontend:
docker compose restart frontend
# Or trigger rebuild if major changes
docker compose up --build
```

#### Issue: Container Memory Issues

**Error**: `Docker daemon error: memory limit exceeded`

**Solution**:
```bash
# Remove old containers and images
docker compose down
docker system prune -a

# Increase Docker memory limit in Docker Desktop settings
# Then restart Docker and rebuild
```

#### Issue: Cannot access or create Github webhooks

**Solution**: View `Special Notes` section above for using ngrok to expose localhost.

### Debug Commands

```bash
# View all environment variables in container
docker compose exec backend env | grep -i database

# Run interactive shell in container
docker compose exec backend /bin/bash
docker compose exec frontend sh

# View real-time logs of all services
docker compose logs -f

# Inspect container details
docker compose exec backend python -c "import sys; print(sys.version)"

# Test backend connectivity from frontend
docker compose exec frontend curl http://backend:8001/api/health
```

## Stopping the Application

### Graceful Shutdown

```bash
# Stop all services (containers continue to exist)
docker compose stop

# Services will respond gracefully to shutdown signal
# Logs show: "[service] Shutdown complete"
```

### Complete Cleanup

```bash
# Stop and remove all containers
docker compose down

# Also remove volumes (careful - this deletes data)
docker compose down -v

# Remove built images
docker compose down --rmi all
```

## Additional Commands

### Useful Docker Compose Commands

```bash
# View service status
docker compose ps

# View logs
docker compose logs -f                    # All services
docker compose logs -f backend            # Single service
docker compose logs -f frontend --tail 100 # Last 100 lines

# Execute commands in running container
docker compose exec backend python -m pip list
docker compose exec frontend npm list

# Restart services
docker compose restart
docker compose restart backend

# Build images without starting
docker compose build

# Remove everything
docker compose down -v --remove-orphans

# Validate docker-compose.yml
docker compose config

# Scale services (for production)
docker compose up -d --scale backend=3
```

### Performance Monitoring

```bash
# View container resource usage
docker stats

# View Docker disk usage
docker system df

# Prune unused resources
docker system prune

# Remove dangly images
docker image prune
```

### Docker Image Management

```bash
# List built images
docker images | grep gitkeeper

# View image details
docker inspect gitkeeper-backend:latest

# Push to Docker Registry (if configured)
docker tag gitkeeper-backend:latest username/gitkeeper-backend:latest
docker push username/gitkeeper-backend:latest
```


## Development Workflow

### Standard Development Process

1. **Start containers**:
   ```bash
   docker compose up
   ```

2. **Make code changes** in your IDE:
   - Backend Python files auto-reload with volume mount
   - Frontend changes may require container rebuild

3. **View changes**:
   - Backend: http://localhost:8001/docs
   - Frontend: http://localhost:3000

4. **Check logs**:
   ```bash
   docker compose logs -f backend
   ```

5. **Stop when done**:
   ```bash
   docker compose down
   ```

### Adding New Dependencies

#### Backend (Python)

1. Add to `backend/requirements.txt`
2. Rebuild container:
   ```bash
   docker compose up --build backend
   ```

#### Frontend (Node)

1. Update `frontend/package.json`
2. Rebuild container:
   ```bash
   docker compose up --build frontend
   ```


## Production Deployment Considerations

> **Note**: This setup is optimized for local development. For production:

1. **Security**:
   - Change all default secrets
   - Remove volume mounts
   - Enable auth/HTTPS
   - Use environment-specific configs

2. **Performance**:
   - Use production base images
   - Enable response caching
   - Consider multi-stage builds
   - Optimize image sizes

3. **Reliability**:
   - Add database service (PostgreSQL)
   - Implement load balancing
   - Add monitoring/logging
   - Configure proper restart policies

4. **Scaling**:
   - Use orchestration platforms (Kubernetes, Docker Swarm)
   - Horizontal scaling of services
   - Database connection pooling


## Support and Documentation

For more information:
- Backend API Docs: http://localhost:8001/docs
- Docker Compose Docs: https://docs.docker.com/compose/
- FastAPI Framework: https://fastapi.tiangolo.com/
- React Framework: https://react.dev/


## Quick Reference

| Task | Command |
|------|---------|
| Start fresh installation | `docker compose up --build` |
| Start normally | `docker compose up` |
| Start in background | `docker compose up -d` |
| View logs | `docker compose logs -f` |
| Stop services | `docker compose stop` |
| Stop & remove containers | `docker compose down` |
| Check service status | `docker compose ps` |
| Restart a service | `docker compose restart backend` |
| Execute command in container | `docker compose exec backend [command]` |
| View resource usage | `docker stats` |
| Clean up all Docker resources | `docker system prune -a` |

---

**Last Updated**: February 2026

**Version**: 1.0

**Author**: Sown0205 | Spryzen 
