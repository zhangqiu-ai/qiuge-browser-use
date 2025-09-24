from typing import Optional, List, Dict, Any
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field

from app.models.chat import MessageType


class MessageCreate(BaseModel):
    """创建消息请求"""
    receiver_id: Optional[str] = None
    group_id: Optional[str] = None
    content: Optional[str] = None
    message_type: MessageType = MessageType.TEXT
    task_id: Optional[str] = None
    
    # 文件相关字段
    file_url: Optional[str] = None
    file_name: Optional[str] = None
    file_size: Optional[int] = None
    file_type: Optional[str] = None
    
    # 数据引用字段
    reference_type: Optional[str] = None
    reference_id: Optional[str] = None
    reference_data: Optional[Dict[str, Any]] = None
    
    
class MessageUpdate(BaseModel):
    """更新消息请求"""
    content: Optional[str] = None
    is_recalled: Optional[bool] = None
    
    
class MessagePublic(BaseModel):
    """公开消息信息"""
    id: str
    sender_id: str
    receiver_id: Optional[str] = None
    group_id: Optional[str] = None
    content: Optional[str] = None
    message_type: MessageType
    file_url: Optional[str] = None
    file_name: Optional[str] = None
    file_size: Optional[int] = None
    file_type: Optional[str] = None
    task_id: Optional[str] = None
    
    # 数据引用字段
    reference_type: Optional[str] = None
    reference_id: Optional[str] = None
    reference_data: Optional[Dict[str, Any]] = None
    
    read_by: List[str] = Field(default_factory=list)
    is_deleted: bool = False
    is_recalled: bool = False
    created_at: datetime
    updated_at: datetime
    
    # 发送者信息
    sender: Optional[Dict[str, Any]] = None
    # 任务信息
    task: Optional[Dict[str, Any]] = None
    

class MessagesPublic(BaseModel):
    """消息列表响应"""
    data: List[MessagePublic]
    count: int
    

class GroupCreate(BaseModel):
    """创建群组请求"""
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    member_ids: List[str] = Field(..., min_items=1)
    

class GroupUpdate(BaseModel):
    """更新群组请求"""
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    avatar: Optional[str] = None
    

class GroupMemberAdd(BaseModel):
    """添加群组成员请求"""
    user_ids: List[str] = Field(..., min_items=1)
    

class GroupMemberRemove(BaseModel):
    """移除群组成员请求"""
    user_ids: List[str] = Field(..., min_items=1)
    

class GroupPublic(BaseModel):
    """公开群组信息"""
    id: str
    name: str
    description: Optional[str] = None
    avatar: Optional[str] = None
    owner_id: str
    max_members: int = 500
    is_public: bool = False
    allow_invite: bool = True
    is_active: bool = True
    created_at: datetime
    updated_at: datetime
    
    # 成员信息
    members: List[Dict[str, Any]] = Field(default_factory=list)
    member_count: int = 0
    

class GroupsPublic(BaseModel):
    """群组列表响应"""
    data: List[GroupPublic]
    count: int
    

class ChatListItem(BaseModel):
    """聊天列表项"""
    chat_id: str  # 对于私聊是user_id，对于群聊是group_id
    chat_type: str  # "private" 或 "group"
    name: str
    avatar: Optional[str] = None
    last_message: Optional[str] = None
    last_message_time: Optional[datetime] = None
    unread_count: int = 0
    is_pinned: bool = False
    is_muted: bool = False


class ChatItemPublic(BaseModel):
    """公开聊天项信息"""
    chat_id: str
    chat_type: str
    name: str
    avatar: Optional[str] = None
    last_message: Optional[str] = None
    last_message_time: Optional[datetime] = None
    unread_count: int = 0
    is_pinned: bool = False
    is_muted: bool = False


class PrivateChatCreate(BaseModel):
    """创建私聊请求"""
    contact_id: str = Field(..., description="联系人ID")
    

class ChatListPublic(BaseModel):
    """聊天列表响应"""
    data: List[ChatListItem]
    count: int
    

class FileUploadResponse(BaseModel):
    """文件上传响应"""
    file_url: str
    file_name: str
    file_size: int
    file_type: str
    

class TaskMessageCreate(BaseModel):
    """任务消息创建请求"""
    task_id: str
    content: Optional[str] = None
    receiver_id: Optional[str] = None
    group_id: Optional[str] = None
    

class TaskUpdateNotification(BaseModel):
    """任务更新通知"""
    task_id: str
    old_status: str
    new_status: str
    updated_by: str
    updated_at: datetime
    message: Optional[str] = None
    

class WebSocketMessage(BaseModel):
    """WebSocket消息格式"""
    type: str  # message, task_update, user_status, etc.
    data: Dict[str, Any]
    timestamp: datetime = Field(default_factory=datetime.now)
    

class MarkAsReadRequest(BaseModel):
    """标记已读请求"""
    message_ids: List[str] = Field(..., min_items=1)


class Message(BaseModel):
    """通用消息响应"""
    message: str