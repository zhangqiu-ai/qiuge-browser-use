"""文件访问权限管理"""

import logging
from typing import Optional, List, Dict, Any
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_

from app.models import User, ChatMessage, ChatGroup
from app.models.chat.chat_group import ChatGroupMember

logger = logging.getLogger(__name__)


class FilePermissionManager:
    """文件权限管理器"""
    
    @staticmethod
    async def can_user_access_file(
        db: AsyncSession,
        user_id: str,
        bucket_name: str,
        object_name: str,
        file_message_id: Optional[str] = None
    ) -> bool:
        """
        检查用户是否有访问文件的权限
        
        Args:
            db: 数据库会话
            user_id: 当前用户ID
            bucket_name: 存储桶名称
            object_name: 对象名称
            file_message_id: 文件消息ID（如果有）
            
        Returns:
            是否有访问权限
        """
        try:
            user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
            
            # 1. 检查是否为文件所有者（基于文件路径）
            file_owner_id = FilePermissionManager._extract_user_from_path(object_name)
            if file_owner_id:
                owner_uuid = UUID(file_owner_id)
                if user_uuid == owner_uuid:
                    logger.info(f"User {user_id} granted access as file owner")
                    return True
            
            # 2. 如果提供了消息ID，检查消息相关权限
            if file_message_id:
                has_message_access = await FilePermissionManager._check_message_access(
                    db, user_uuid, file_message_id
                )
                if has_message_access:
                    logger.info(f"User {user_id} granted access via message permissions")
                    return True
            
            # 3. 检查是否有聊天记录中的文件访问权限
            has_chat_access = await FilePermissionManager._check_chat_file_access(
                db, user_uuid, bucket_name, object_name
            )
            if has_chat_access:
                logger.info(f"User {user_id} granted access via chat history")
                return True
            
            # 4. 超级用户总是有权限
            user = await db.get(User, user_uuid)
            if user and user.is_superuser:
                logger.info(f"User {user_id} granted access as superuser")
                return True
            
            logger.warning(f"User {user_id} denied access to file {bucket_name}/{object_name}")
            return False
            
        except Exception as e:
            logger.error(f"Error checking file access permission: {e}")
            return False
    
    @staticmethod
    def _extract_user_from_path(object_name: str) -> Optional[str]:
        """
        从对象路径中提取用户ID
        
        Args:
            object_name: MinIO对象名称（如：user_id/2024/01/01/filename.jpg）
            
        Returns:
            用户ID或None
        """
        try:
            # 假设文件路径格式为: user_id/year/month/day/filename.ext
            parts = object_name.split('/')
            if len(parts) >= 1:
                potential_user_id = parts[0]
                # 验证是否为有效的UUID格式
                try:
                    UUID(potential_user_id)
                    return potential_user_id
                except ValueError:
                    pass
            
            return None
            
        except Exception as e:
            logger.error(f"Error extracting user from path {object_name}: {e}")
            return None
    
    @staticmethod
    async def _check_message_access(
        db: AsyncSession,
        user_id: UUID,
        message_id: str
    ) -> bool:
        """
        检查用户是否可以访问消息中的文件
        
        Args:
            db: 数据库会话
            user_id: 用户ID
            message_id: 消息ID
            
        Returns:
            是否有访问权限
        """
        try:
            message_uuid = UUID(message_id)
            
            # 查询消息
            query = select(ChatMessage).where(
                and_(
                    ChatMessage.id == message_uuid,
                    ChatMessage.is_deleted == False
                )
            )
            result = await db.execute(query)
            message = result.scalar_one_or_none()
            
            if not message:
                return False
            
            # 检查是否为消息发送者
            if message.sender_id == user_id:
                return True
            
            # 检查是否为私聊接收者
            if message.receiver_id == user_id:
                return True
            
            # 检查是否为群聊成员
            if message.group_id:
                is_group_member = await FilePermissionManager._check_group_membership(
                    db, user_id, message.group_id
                )
                if is_group_member:
                    return True
            
            return False
            
        except Exception as e:
            logger.error(f"Error checking message access: {e}")
            return False
    
    @staticmethod
    async def _check_group_membership(
        db: AsyncSession,
        user_id: UUID,
        group_id: UUID
    ) -> bool:
        """检查用户是否为群组成员"""
        try:
            query = select(ChatGroupMember).where(
                and_(
                    ChatGroupMember.user_id == user_id,
                    ChatGroupMember.group_id == group_id
                )
            )
            result = await db.execute(query)
            membership = result.scalar_one_or_none()
            
            return membership is not None
            
        except Exception as e:
            logger.error(f"Error checking group membership: {e}")
            return False
    
    @staticmethod
    async def _check_chat_file_access(
        db: AsyncSession,
        user_id: UUID,
        bucket_name: str,
        object_name: str
    ) -> bool:
        """
        检查用户是否在聊天记录中有访问此文件的权限
        
        Args:
            db: 数据库会话
            user_id: 用户ID
            bucket_name: 存储桶名称
            object_name: 对象名称
            
        Returns:
            是否有访问权限
        """
        try:
            # 构建文件URL
            file_url = f"/api/v1/chat/files/{bucket_name}/{object_name}"
            
            # 查询包含此文件的消息
            query = select(ChatMessage).where(
                and_(
                    ChatMessage.file_url.like(f"%{object_name}%"),
                    ChatMessage.is_deleted == False
                )
            )
            result = await db.execute(query)
            messages = result.scalars().all()
            
            for message in messages:
                # 检查用户是否与此消息相关
                if message.sender_id == user_id or message.receiver_id == user_id:
                    return True
                
                # 如果是群聊消息，检查群组成员身份
                if message.group_id:
                    is_member = await FilePermissionManager._check_group_membership(
                        db, user_id, message.group_id
                    )
                    if is_member:
                        return True
            
            return False
            
        except Exception as e:
            logger.error(f"Error checking chat file access: {e}")
            return False
    
    @staticmethod
    async def get_user_accessible_files(
        db: AsyncSession,
        user_id: str,
        bucket_name: Optional[str] = None,
        limit: int = 100
    ) -> List[Dict[str, Any]]:
        """
        获取用户可访问的文件列表
        
        Args:
            db: 数据库会话
            user_id: 用户ID
            bucket_name: 存储桶名称（可选）
            limit: 限制数量
            
        Returns:
            文件信息列表
        """
        try:
            user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
            
            # 查询用户相关的文件消息
            query = select(ChatMessage).where(
                and_(
                    or_(
                        ChatMessage.sender_id == user_uuid,
                        ChatMessage.receiver_id == user_uuid
                    ),
                    ChatMessage.file_url.isnot(None),
                    ChatMessage.is_deleted == False
                )
            ).order_by(ChatMessage.created_at.desc()).limit(limit)
            
            result = await db.execute(query)
            messages = result.scalars().all()
            
            files = []
            for message in messages:
                if message.file_url:
                    file_info = {
                        "message_id": str(message.id),
                        "file_url": message.file_url,
                        "file_name": message.file_name,
                        "file_size": message.file_size,
                        "file_type": message.file_type,
                        "message_type": message.message_type,
                        "created_at": message.created_at,
                        "sender_id": str(message.sender_id)
                    }
                    
                    # 如果指定了bucket_name，只返回匹配的文件
                    if bucket_name:
                        if f"/{bucket_name}/" in message.file_url:
                            files.append(file_info)
                    else:
                        files.append(file_info)
            
            return files
            
        except Exception as e:
            logger.error(f"Error getting user accessible files: {e}")
            return []
    
    @staticmethod
    async def revoke_file_access(
        db: AsyncSession,
        user_id: str,
        message_id: str
    ) -> bool:
        """
        撤销文件访问权限（软删除消息）
        
        Args:
            db: 数据库会话
            user_id: 用户ID
            message_id: 消息ID
            
        Returns:
            是否成功撤销
        """
        try:
            user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
            message_uuid = UUID(message_id)
            
            # 查询消息
            query = select(ChatMessage).where(
                and_(
                    ChatMessage.id == message_uuid,
                    ChatMessage.sender_id == user_uuid,  # 只有发送者可以撤销
                    ChatMessage.is_deleted == False
                )
            )
            result = await db.execute(query)
            message = result.scalar_one_or_none()
            
            if not message:
                return False
            
            # 软删除消息
            message.is_deleted = True
            await db.commit()
            
            logger.info(f"File access revoked for message {message_id} by user {user_id}")
            return True
            
        except Exception as e:
            logger.error(f"Error revoking file access: {e}")
            await db.rollback()
            return False
