from enum import Enum
from pydantic import BaseModel
from pydantic.networks import EmailStr


class NotificationType(str, Enum):
    """通知类型枚举"""
    TRADE = "trade"
    LAUNCHPOOL = "launchpool"
    BTC_SENTIMENT_INDEX = "btc_sentiment_index"


class WechatMessage(BaseModel):
    """
    Schema for WeChat message request
    """

    wxid: str
    content: str


class EmailMessage(BaseModel):
    """
    Schema for email message request
    """

    email_to: EmailStr
    subject: str
    str_content: str
