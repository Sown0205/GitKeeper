"""Configuration settings for GitKeeper backend"""
import os
import sys
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent.parent

def detect_environment():
    """
    Auto-detect environment based on multiple indicators.
    Priority:
    1. Explicit APP_ENV variable
    2. Common production environment indicators
    3. Default to 'development'
    """
    # 1. Check explicit APP_ENV
    if os.environ.get('APP_ENV'):
        return os.environ.get('APP_ENV')

    # 2. Check common production env indicators
    production_indicators = [
        os.environ.get('PRODUCTION') == 'true',
        os.environ.get('NODE_ENV') == 'production',
        os.environ.get('ENVIRONMENT') == 'production',
        os.environ.get('RAILWAY_ENVIRONMENT') is not None,  # Railway.app
        os.environ.get('RENDER') is not None,  # Render.com
        os.environ.get('VERCEL') is not None,  # Vercel
        os.environ.get('HEROKU_APP_NAME') is not None,  # Heroku
        os.environ.get('AWS_EXECUTION_ENV') is not None,  # AWS Lambda
        os.environ.get('AZURE_FUNCTIONS_ENVIRONMENT') is not None,  # Azure Functions
        os.environ.get('FLY_APP_NAME') is not None,  # Fly.io
    ]

    if any(production_indicators):
        return 'production'

    # 3. Default to development
    return 'development'

APP_ENV = detect_environment()

# Load environment-specific .env file
# Priority: .env.{environment} -> .env (fallback)
env_file = ROOT_DIR / f'.env.{APP_ENV}'
if env_file.exists():
    load_dotenv(env_file)
else:
    # Fallback to .env if environment-specific file doesn't exist
    load_dotenv(ROOT_DIR / '.env')

# Log which environment is being used (helpful for debugging)
print(f"[GitKeeper] Running in {APP_ENV} mode, loaded: {env_file if env_file.exists() else ROOT_DIR / '.env'}")

# Database
DATABASE_URL = os.environ.get('DATABASE_URL', '')
if DATABASE_URL.startswith('postgresql://'):
    ASYNC_DATABASE_URL = DATABASE_URL.replace('postgresql://', 'postgresql+asyncpg://')
else:
    ASYNC_DATABASE_URL = DATABASE_URL

# JWT
JWT_SECRET = os.environ.get('JWT_SECRET', 'default-secret-key')
JWT_ALGORITHM = os.environ.get('JWT_ALGORITHM', 'HS256')
JWT_EXPIRY_HOURS = int(os.environ.get('JWT_EXPIRY_HOURS', '24'))

# GitHub OAuth
GITHUB_CLIENT_ID = os.environ.get('GITHUB_CLIENT_ID', '')
GITHUB_CLIENT_SECRET = os.environ.get('GITHUB_CLIENT_SECRET', '')
GITHUB_REDIRECT_URI = os.environ.get('GITHUB_REDIRECT_URI', '')

# Webhook URL (must be publicly accessible for GitHub to reach)
# If not set, falls back to deriving from GITHUB_REDIRECT_URI
# Used only in development environment, since Github can not access localhost
WEBHOOK_BASE_URL = os.environ.get('WEBHOOK_BASE_URL', '')

# Gmail SMTP Email
SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
SMTP_USER = os.environ.get('SMTP_USER', '')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
SMTP_FROM_EMAIL = os.environ.get('SMTP_FROM_EMAIL', '')
SMTP_FROM_NAME = os.environ.get('SMTP_FROM_NAME', 'GitKeeper')

# Stripe
STRIPE_API_KEY = os.environ.get('STRIPE_SECRET_KEY', '')
STRIPE_PUBLISHABLE_KEY = os.environ.get('STRIPE_PUBLISHABLE_KEY', '')
STRIPE_WEBHOOK_SECRET = os.environ.get('STRIPE_WEBHOOK_SECRET', '')

# Payment Tiers
PAYMENT_TIERS = {
    'free': {
        'name': 'Free',
        'price': 0,
        'max_repos': 3,
        'max_webhooks': 1,
        'features': ['Basic secret scanning', '80+ detection patterns', 'Email alerts']
    },
    'pro': {
        'name': 'Pro',
        'price': 10.00,
        'max_repos': -1,  # Unlimited
        'max_webhooks': 3,
        'features': ['Unlimited repo scans', '3 webhook automations', 'Priority email alerts', 'Scheduled scans']
    },
    'ultimate': {
        'name': 'Ultimate',
        'price': 20.00,
        'max_repos': -1,  # Unlimited
        'max_webhooks': -1,  # Unlimited
        'features': ['Unlimited repo scans', 'Unlimited webhooks', 'Priority support', 'Advanced analytics']
    }
}

# Frontend URL (for OAuth redirects - development only)
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:3000')

# CORS
CORS_ORIGINS = os.environ.get('CORS_ORIGINS', '*')
