"""Secret scanning service"""
import re
import logging

logger = logging.getLogger(__name__)

# Directories to skip during scanning
SKIP_DIRECTORIES = {
    'node_modules', '.git', 'vendor', 'venv', '.venv', 'env', '__pycache__',
    '.tox', '.pytest_cache', '.mypy_cache', 'dist', 'build', '.next',
    'coverage', '.coverage', '.nyc_output', 'bower_components'
}

# File extensions to skip
SKIP_EXTENSIONS = {
    '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.woff', '.woff2',
    '.ttf', '.eot', '.mp3', '.mp4', '.wav', '.pdf', '.zip', '.tar', '.gz',
    '.exe', '.dll', '.so', '.dylib', '.pyc', '.pyo', '.class', '.jar',
    '.min.js', '.min.css', '.map', '.lock'
}

# Maximum file size (5MB)
MAX_FILE_SIZE = 5 * 1024 * 1024

# Comprehensive secret detection patterns
SECRET_PATTERNS = {
    # AWS
    'aws_access_key': {
        'pattern': r'AKIA[0-9A-Z]{16}',
        'severity': 'critical',
        'description': 'AWS Access Key ID'
    },
    'aws_secret_key': {
        'pattern': r'(?i)aws[_\-]?secret[_\-]?access[_\-]?key[\s]*[=:]\s*[\'"]?([A-Za-z0-9/+=]{40})[\'"]?',
        'severity': 'critical',
        'description': 'AWS Secret Access Key'
    },
    
    # GitHub
    'github_pat': {
        'pattern': r'ghp_[A-Za-z0-9_]{36,}',
        'severity': 'critical',
        'description': 'GitHub Personal Access Token'
    },
    'github_oauth': {
        'pattern': r'gho_[A-Za-z0-9_]{36,}',
        'severity': 'critical',
        'description': 'GitHub OAuth Token'
    },
    
    # Google/GCP
    'google_api_key': {
        'pattern': r'AIza[0-9A-Za-z\-_]{35}',
        'severity': 'high',
        'description': 'Google API Key'
    },
    'gcp_service_account': {
        'pattern': r'\"type\":\s*\"service_account\"',
        'severity': 'critical',
        'description': 'GCP Service Account JSON'
    },
    
    # Stripe
    'stripe_live_secret': {
        'pattern': r'sk_live_[0-9a-zA-Z]{24,}',
        'severity': 'critical',
        'description': 'Stripe Live Secret Key'
    },
    'stripe_test_secret': {
        'pattern': r'sk_test_[0-9a-zA-Z]{24,}',
        'severity': 'medium',
        'description': 'Stripe Test Secret Key'
    },
    
    # Databases
    'mongodb_uri': {
        'pattern': r'mongodb(?:\+srv)?:\/\/[^\s\'\"<>]+:[^\s\'\"<>]+@[^\s\'\"<>]+',
        'severity': 'critical',
        'description': 'MongoDB Connection String'
    },
    'postgresql_uri': {
        'pattern': r'postgres(?:ql)?:\/\/[^\s\'\"<>]+:[^\s\'\"<>]+@[^\s\'\"<>]+',
        'severity': 'critical',
        'description': 'PostgreSQL Connection String'
    },
    'mysql_uri': {
        'pattern': r'mysql:\/\/[^\s\'\"<>]+:[^\s\'\"<>]+@[^\s\'\"<>]+',
        'severity': 'critical',
        'description': 'MySQL Connection String'
    },
    'redis_uri': {
        'pattern': r'redis:\/\/[^\s\'\"<>]*:[^\s\'\"<>]+@[^\s\'\"<>]+',
        'severity': 'critical',
        'description': 'Redis Connection String'
    },
    
    # Slack
    'slack_token': {
        'pattern': r'xox[baprs]-[0-9a-zA-Z]{10,48}',
        'severity': 'high',
        'description': 'Slack Token'
    },
    'slack_webhook': {
        'pattern': r'https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+',
        'severity': 'high',
        'description': 'Slack Webhook URL'
    },
    
    # Discord
    'discord_token': {
        'pattern': r'[MN][A-Za-z\d]{23,}\.[\w-]{6}\.[\w-]{27}',
        'severity': 'critical',
        'description': 'Discord Bot Token'
    },
    'discord_webhook': {
        'pattern': r'https:\/\/discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_\-]+',
        'severity': 'high',
        'description': 'Discord Webhook URL'
    },
    
    # AI Services
    'openai_api_key': {
        'pattern': r'sk-[A-Za-z0-9]{48}',
        'severity': 'critical',
        'description': 'OpenAI API Key'
    },
    'openai_api_key_new': {
        'pattern': r'sk-proj-[A-Za-z0-9_\-]{48,}',
        'severity': 'critical',
        'description': 'OpenAI Project API Key'
    },
    
    # Twilio
    'twilio_account_sid': {
        'pattern': r'AC[a-f0-9]{32}',
        'severity': 'high',
        'description': 'Twilio Account SID'
    },
    
    # SendGrid
    'sendgrid_api_key': {
        'pattern': r'SG\.[A-Za-z0-9_\-]{22}\.[A-Za-z0-9_\-]{43}',
        'severity': 'critical',
        'description': 'SendGrid API Key'
    },
    
    # Generic
    'private_key': {
        'pattern': r'-----BEGIN (?:RSA |DSA |EC |OPENSSH |PGP )?PRIVATE KEY-----',
        'severity': 'critical',
        'description': 'Private Key'
    },
    'jwt_token': {
        'pattern': r'eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',
        'severity': 'high',
        'description': 'JWT Token'
    },
    'generic_api_key': {
        'pattern': r'(?i)api[_\-]?key[\s]*[=:]\s*[\'"]?([A-Za-z0-9_\-]{20,})[\'"]?',
        'severity': 'medium',
        'description': 'Generic API Key'
    },
    'generic_secret': {
        'pattern': r'(?i)secret[\s]*[=:]\s*[\'"]?([A-Za-z0-9_\-]{16,})[\'"]?',
        'severity': 'medium',
        'description': 'Generic Secret'
    },
    'generic_password': {
        'pattern': r'(?i)password[\s]*[=:]\s*[\'"]?([^\s\'\"]{8,})[\'"]?',
        'severity': 'high',
        'description': 'Password'
    }
}


class SecretScanner:
    @staticmethod
    def mask_secret(secret: str, visible_chars: int = 4) -> str:
        """Mask a secret, showing only first and last few characters"""
        if len(secret) <= visible_chars * 2:
            return '*' * len(secret)
        return secret[:visible_chars] + '*' * (len(secret) - visible_chars * 2) + secret[-visible_chars:]
    
    @staticmethod
    def scan_content(content: str, file_path: str) -> list:
        """Scan content for secrets"""
        findings = []
        lines = content.split('\n')
        
        for line_num, line in enumerate(lines, 1):
            for secret_type, config in SECRET_PATTERNS.items():
                matches = re.findall(config['pattern'], line)
                for match in matches:
                    secret_value = match if isinstance(match, str) else match[0] if match else ""
                    if secret_value:
                        findings.append({
                            'secret_type': secret_type,
                            'file_path': file_path,
                            'line_number': line_num,
                            'masked_secret': SecretScanner.mask_secret(secret_value),
                            'severity': config['severity']
                        })
        
        return findings
    
    @staticmethod
    def should_skip_file(file_path: str, file_size: int = 0) -> bool:
        """Check if a file should be skipped"""
        from pathlib import Path
        
        path_parts = file_path.split('/')
        if any(part in SKIP_DIRECTORIES for part in path_parts):
            return True
        
        ext = Path(file_path).suffix.lower()
        if ext in SKIP_EXTENSIONS:
            return True
        
        if file_size > MAX_FILE_SIZE:
            return True
        
        return False
