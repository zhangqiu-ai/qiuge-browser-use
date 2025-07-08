from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo
import emails  # type: ignore
import jwt
from jinja2 import Template
from jwt.exceptions import InvalidTokenError
import random
import string
import secrets
import re


from app.core import security
from app.core.config import settings
from app.my_logger import log


@dataclass
class EmailData:
    html_content: str
    subject: str


def render_email_template(*, template_name: str, context: dict[str, Any]) -> str:
    """
    Render an HTML email template with the given context.
    Raises FileNotFoundError if template doesn't exist.
    """
    template_path = Path(__file__).parent / "email-templates" / "build" / template_name
    if not template_path.exists():
        raise FileNotFoundError(f"Email template {template_name} not found")

    template_str = template_path.read_text()
    html_content = Template(template_str).render(context)
    return html_content


async def send_email(
    *,
    email_to: str,
    subject: str = "",
    html_content: str = "",
) -> bool:
    """
    Send an email using the configured SMTP server.
    Returns True if email was sent successfully, False otherwise.
    """
    if not settings.get_emails_enabled:
        log.warning("Email sending is disabled. Check email configuration.")
        return False

    if not re.match(r"[^@]+@[^@]+\.[^@]+", email_to):
        log.error(f"Invalid email address: {email_to}")
        return False

    try:
        log.info(f"发送邮件: {email_to}")
        smtp_options = {"host": settings.SMTP_HOST, "port": settings.SMTP_PORT}
        log.debug(f"SMTP配置: {smtp_options}")
        
        message = emails.Message(
            subject=subject,
            html=html_content,
            mail_from=(settings.EMAILS_FROM_NAME, settings.EMAILS_FROM_EMAIL),
        )

        
        # 添加日志以便调试
        log.debug(f"SMTP配置: {smtp_options}")
        
        # 检查TLS和SSL配置
        if settings.SMTP_TLS:
            smtp_options["tls"] = True
        elif settings.SMTP_SSL:
            smtp_options["ssl"] = True
            
        # 检查认证信息
        if settings.SMTP_USER:
            smtp_options["user"] = settings.SMTP_USER
        if settings.SMTP_PASSWORD:
            smtp_options["password"] = settings.SMTP_PASSWORD
            
        # 增加超时设置以防止长时间阻塞
        smtp_options["timeout"] = 10  # 10秒超时
        
        # 使用 try/except 包装发送过程
        try:
            # 使用 asyncio 在线程池中运行邮件发送操作
            import asyncio
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None, lambda: message.send(to=email_to, smtp=smtp_options)
            )
            
            # 检查响应
            if response is None:
                log.error("SMTP 服务器未返回响应")
                return False
                
            if response.status_code not in [250, 251, 252]:
                log.error(f"Failed to send email. SMTP response: {response.status_code}")
                return False
                
            log.info(f"Email sent successfully to {email_to}")
            return True
            
        except Exception as inner_e:
            log.error(f"发送邮件时发生内部错误: {str(inner_e)}")
            return False

    except Exception as e:
        log.error(f"Error sending email: {str(e)}")
        return False


def generate_test_email(
    email_to: str, subject: str = "", str_content: str = ""
) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - {subject}"

    html_content = render_email_template(
        template_name="test_email.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "email": email_to,
            "str_content": str_content,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_reset_password_email(email_to: str, email: str, token: str) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - Password recovery for user {email}"
    link = f"{settings.FRONTEND_HOST}/reset-password?token={token}"
    html_content = render_email_template(
        template_name="reset_password.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "username": email,
            "email": email_to,
            "valid_hours": settings.EMAIL_RESET_TOKEN_EXPIRE_HOURS,
            "link": link,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_new_account_email(
    email_to: str, username: str, password: str
) -> EmailData:
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - New account for user {username}"
    html_content = render_email_template(
        template_name="new_account.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "username": username,
            "password": password,
            "email": email_to,
            "link": settings.FRONTEND_HOST,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_password_reset_token(email: str) -> str:
    """
    Generate a secure password reset token with JWT.
    Includes additional security measures and a unique token ID.
    """
    token_id = secrets.token_hex(16)  # Generate unique token ID
    delta = timedelta(hours=settings.EMAIL_RESET_TOKEN_EXPIRE_HOURS)
    now = datetime.now(timezone.utc)
    expires = now + delta

    encoded_jwt = jwt.encode(
        {
            "jti": token_id,  # JWT ID
            "exp": expires.timestamp(),
            "nbf": now.timestamp(),
            "sub": email,
            "type": "password_reset",
            "iss": settings.PROJECT_NAME,
        },
        settings.SECRET_KEY,
        algorithm=security.ALGORITHM,
    )
    return encoded_jwt


def verify_password_reset_token(token: str) -> str | None:
    """
    Verify a password reset token.
    Returns the email if valid, None otherwise.
    """
    try:
        decoded_token = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[security.ALGORITHM],
            options={
                "require": ["exp", "nbf", "sub", "jti", "type"],
                "verify_exp": True,
                "verify_nbf": True,
            },
        )

        # Verify token type
        if decoded_token.get("type") != "password_reset":
            log.warning("Invalid token type for password reset")
            return None

        return str(decoded_token["sub"])

    except jwt.ExpiredSignatureError:
        log.warning("Expired password reset token")
        return None
    except jwt.InvalidTokenError as e:
        log.warning(f"Invalid password reset token: {str(e)}")
        return None


def cn_now() -> datetime:
    """返回当前中国标准时间（不带时区信息）"""
    # 获取带时区的时间后，转换为不带时区的时间
    return datetime.now(ZoneInfo("Asia/Shanghai")).replace(tzinfo=None)


def generate_verification_code(length: int = 6) -> str:
    """Generate a secure random verification code."""
    if not 4 <= length <= 12:
        raise ValueError("Verification code length must be between 4 and 12")
    return "".join(secrets.choice(string.digits) for _ in range(length))


def generate_email_verification_code(
    email_to: str, code: str, action_type: str = "Email Verification"
) -> EmailData:
    """
    Generate email verification code email.

    Args:
        email_to: The recipient's email address
        code: The verification code
        action_type: The type of verification ("Email Verification" or "Password Reset")
    """
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - {action_type}"
    html_content = render_email_template(
        template_name="verification_code.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "email": email_to,
            "code": code,
            "valid_minutes": 10,  # Verification code valid for 10 minutes
            "action_type": action_type,
        },
    )
    return EmailData(html_content=html_content, subject=subject)


def generate_verification_token(email: str, code: str) -> str:
    """Generate a secure JWT token for email verification."""
    token_id = secrets.token_hex(16)
    delta = timedelta(minutes=10)  # Token valid for 10 minutes
    now = datetime.now(timezone.utc)
    expires = now + delta

    encoded_jwt = jwt.encode(
        {
            "jti": token_id,
            "exp": expires.timestamp(),
            "nbf": now.timestamp(),
            "sub": email,
            "code": code,
            "type": "email_verification",
            "iss": settings.PROJECT_NAME,
        },
        settings.SECRET_KEY,
        algorithm=security.ALGORITHM,
    )
    return encoded_jwt


def verify_verification_code(token: str, code: str) -> str | None:
    """
    Verify an email verification code token.
    Returns the email if valid, None otherwise.
    """
    try:
        decoded_token = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[security.ALGORITHM],
            options={
                "require": ["exp", "nbf", "sub", "jti", "type", "code"],
                "verify_exp": True,
                "verify_nbf": True,
            },
        )

        # Verify token type and code
        if decoded_token.get("type") != "email_verification":
            log.warning("Invalid token type for email verification")
            return None

        if decoded_token.get("code") != code:
            log.warning("Invalid verification code")
            return None

        return str(decoded_token["sub"])

    except jwt.ExpiredSignatureError:
        log.warning("Expired verification token")
        return None
    except jwt.InvalidTokenError as e:
        log.warning(f"Invalid verification token: {str(e)}")
        return None


# 生成交易通知邮件
def generate_trade_notification_email(
    email_to: str,
    subject: str,
    str_content: str,
) -> EmailData:
    """
    生成交易通知邮件
    
    Args:
        email_to: 收件人邮箱
        subject: 邮件主题
        str_content: 邮件内容
    """
    project_name = settings.PROJECT_NAME
    subject = f"{project_name} - {subject}"
    now = cn_now()  # 获取当前时间
    html_content = render_email_template(
        template_name="trade_notification.html",
        context={
            "project_name": settings.PROJECT_NAME,
            "email": email_to,
            "content": str_content,
            "now": now,  # 传递当前时间到模板
        },
    )
    return EmailData(html_content=html_content, subject=subject)
