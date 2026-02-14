"""Email service using Gmail SMTP"""
import logging
import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

from config.settings import (
    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD,
    SMTP_FROM_EMAIL, SMTP_FROM_NAME
)

logger = logging.getLogger(__name__)


class EmailService:
    @staticmethod
    async def _send_email(to_email: str, subject: str, html_content: str) -> Optional[dict]:
        """Send an email using Gmail SMTP"""
        if not SMTP_USER or not SMTP_PASSWORD:
            logger.warning("SMTP credentials not configured, skipping email")
            return None

        try:
            message = MIMEMultipart("alternative")
            message["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
            message["To"] = to_email
            message["Subject"] = subject

            html_part = MIMEText(html_content, "html")
            message.attach(html_part)

            await aiosmtplib.send(
                message,
                hostname=SMTP_HOST,
                port=SMTP_PORT,
                start_tls=True,
                username=SMTP_USER,
                password=SMTP_PASSWORD,
            )

            logger.info(f"Email sent to {to_email}")
            return {"success": True, "to": to_email}
        except Exception as e:
            logger.error(f"Failed to send email: {str(e)}")
            return None

    @staticmethod
    async def send_alert_email(
        to_email: str,
        username: str,
        repo_name: str,
        secrets_found: int,
        scan_id: str,
        findings_summary: dict
    ) -> Optional[dict]:
        """Send email alert when secrets are found"""
        severity_html = ""
        for severity, count in findings_summary.items():
            if count > 0:
                color = {
                    "critical": "#ef4444",
                    "high": "#f97316",
                    "medium": "#eab308",
                    "low": "#3b82f6"
                }.get(severity, "#6b7280")
                severity_html += f'<span style="color: {color}; font-weight: bold;">{severity.upper()}: {count}</span> | '
        severity_html = severity_html.rstrip(' | ')

        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #e2e8f0; padding: 20px; border-radius: 10px;">
            <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #22d3ee; margin: 0;">GitKeeper Alert</h1>
                <p style="color: #94a3b8;">Security Scan Report</p>
            </div>

            <div style="background: #1e293b; padding: 20px; border-radius: 8px; border-left: 4px solid #ef4444;">
                <h2 style="color: #f87171; margin-top: 0;">Secrets Detected!</h2>
                <p>Hi <strong>{username}</strong>,</p>
                <p>A security scan on your repository <strong style="color: #22d3ee;">{repo_name}</strong> has detected <strong style="color: #ef4444;">{secrets_found} exposed secret(s)</strong>.</p>
            </div>

            <div style="margin-top: 20px; padding: 15px; background: #1e293b; border-radius: 8px;">
                <h3 style="color: #22d3ee; margin-top: 0;">Severity Breakdown</h3>
                <p>{severity_html}</p>
            </div>

            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #334155; text-align: center; color: #64748b; font-size: 12px;">
                <p>GitKeeper - Protecting your code from exposed secrets</p>
            </div>
        </div>
        """

        subject = f"GitKeeper Alert: {secrets_found} secrets found in {repo_name}"
        return await EmailService._send_email(to_email, subject, html_content)

    @staticmethod
    async def send_test_email(to_email: str, username: str) -> Optional[dict]:
        """Send a test email"""
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #e2e8f0; padding: 20px; border-radius: 10px;">
            <h1 style="color: #22d3ee;">GitKeeper Test Email</h1>
            <p>Hi {username}, this is a test email from GitKeeper.</p>
            <p style="color: #10b981;">Your email notifications are working correctly!</p>
        </div>
        """

        return await EmailService._send_email(to_email, "GitKeeper - Test Email", html_content)
