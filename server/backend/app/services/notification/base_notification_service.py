from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
import asyncio
from functools import wraps

from app.services.notification.types import WechatMessage, EmailMessage
from app.utils.utils import generate_notification_email, send_email
from app.my_logger import log

# 创建信号量来限制并发请求数
_notification_semaphore = asyncio.Semaphore(10)  # 最多10个并发通知
_last_notification_time = {}  # 用于记录每个用户的最后通知时间


def rate_limit(min_interval: float = 60.0):  # 默认最小间隔60秒
    """速率限制装饰器

    Args:
        min_interval: 最小请求间隔（秒）
    """

    def decorator(func):
        @wraps(func)
        async def wrapper(self, *args, **kwargs):
            # 获取接收者ID（从通知对象中）
            recipient_id = None
            if args and isinstance(args[0], (WechatMessage, EmailMessage)):
                if hasattr(args[0], "wxid"):
                    recipient_id = args[0].wxid
                elif hasattr(args[0], "email_to"):
                    recipient_id = args[0].email_to

            if recipient_id:
                # 检查距离上次通知的时间间隔
                current_time = asyncio.get_event_loop().time()
                if recipient_id in _last_notification_time:
                    elapsed = current_time - _last_notification_time[recipient_id]
                    if elapsed < min_interval:
                        wait_time = min_interval - elapsed
                        log.info(
                            f"等待 {wait_time:.1f} 秒后发送下一条通知到 {recipient_id}"
                        )
                        await asyncio.sleep(wait_time)

            # 使用信号量限制并发
            async with _notification_semaphore:
                try:
                    result = await func(self, *args, **kwargs)
                    if recipient_id:
                        _last_notification_time[recipient_id] = (
                            asyncio.get_event_loop().time()
                        )
                    return result
                except Exception as e:
                    log.error(f"发送通知失败: {str(e)}")
                    raise

        return wrapper

    return decorator


class BaseNotificationService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.send_wechat_message_recipients = []
        self.send_email_message_recipients = []

    @rate_limit(min_interval=5)  # 每个接收者至少间隔5秒
    async def send_wechat_message(self, message: WechatMessage):
        """发送微信消息"""
        try:
            log.info(f"发送微信消息: {message.wxid} - {message.content}")
        except Exception as e:
            log.error(f"发送微信消息失败: {str(e)}")
            raise

    @rate_limit(min_interval=5)  # 每个接收者至少间隔5秒钟
    async def send_email_message(self, message: EmailMessage):
        """发送邮件消息"""
        try:
            email_data = generate_notification_email(
                email_to=message.email_to,
                subject=message.subject,
                str_content=message.str_content,
            )

            success = await send_email(
                email_to=message.email_to,
                subject=email_data.subject,
                html_content=email_data.html_content,
            )

            if not success:
                log.error(f"发送邮件失败: {message.email_to}")
                raise Exception("Failed to send email")

        except Exception as e:
            log.error(f"发送邮件消息失败: {str(e)}")
            raise

    def _clear_recipients(self):
        """清空接收者列表"""
        self.send_wechat_message_recipients = []
        self.send_email_message_recipients = []
