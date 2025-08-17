import json
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, desc, func
from sqlalchemy.orm import selectinload

from app.models import ChatMessage, ChatGroup, User, JobTask, MessageType
from app.core.websocket import redis_handler
from .schemas import (
    MessageCreate, MessagePublic, GroupCreate, GroupPublic,
    ChatListItem, TaskUpdateNotification, WebSocketMessage
)

logger = logging.getLogger(__name__)


class ChatService:
    """聊天服务"""
    
    @staticmethod
    async def create_message(
        db: AsyncSession,
        message_data: MessageCreate,
        sender_id: str
    ) -> ChatMessage:
        """创建消息"""
        from uuid import UUID
        
        # 确保ID是UUID类型
        sender_uuid = UUID(sender_id) if isinstance(sender_id, str) else sender_id
        receiver_uuid = UUID(message_data.receiver_id) if message_data.receiver_id and isinstance(message_data.receiver_id, str) else message_data.receiver_id
        group_uuid = UUID(message_data.group_id) if message_data.group_id and isinstance(message_data.group_id, str) else message_data.group_id
        task_uuid = UUID(message_data.task_id) if message_data.task_id and isinstance(message_data.task_id, str) else message_data.task_id
        
        # 创建消息对象
        try:
            # 对于引用消息，暂时使用 TEXT 类型存储，通过 reference_type 和 reference_data 来区分
            actual_message_type = message_data.message_type
            if actual_message_type == MessageType.REFERENCE:
                actual_message_type = MessageType.TEXT
            
            message = ChatMessage(
                sender_id=sender_uuid,
                receiver_id=receiver_uuid,
                group_id=group_uuid,
                content=message_data.content,
                message_type=actual_message_type,
                task_id=task_uuid,
                file_url=message_data.file_url,
                file_name=message_data.file_name,
                file_size=message_data.file_size,
                file_type=message_data.file_type,
                reference_type=message_data.reference_type,
                reference_id=message_data.reference_id,
                reference_data=message_data.reference_data,
                read_by=[str(sender_uuid)]  # 发送者默认已读，数组中存储字符串
            )
            
            logger.info(f"Creating message with reference_id: {message_data.reference_id}, type: {type(message_data.reference_id)}")
            logger.info(f"Reference data: {message_data.reference_data}")
            
            db.add(message)
            await db.commit()
            await db.refresh(message)
        except Exception as e:
            logger.error(f"Error creating message: {e}")
            await db.rollback()
            raise
        
        # 在数据库事务成功后，异步发送WebSocket通知
        # 使用 asyncio.create_task 确保不阻塞主流程
        import asyncio
        try:
            asyncio.create_task(ChatService._send_message_notification(message))
        except Exception as e:
            logger.warning(f"Failed to create WebSocket notification task: {e}")
            # 不影响消息创建，继续执行
        
        return message
        
    @staticmethod
    async def get_messages(
        db: AsyncSession,
        user_id: str,
        chat_id: str,
        chat_type: str,
        skip: int = 0,
        limit: int = 50
    ) -> List[ChatMessage]:
        """获取聊天消息"""
        from uuid import UUID
        
        # 确保ID是UUID类型
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        chat_uuid = UUID(chat_id) if isinstance(chat_id, str) else chat_id
        
        query = select(ChatMessage).options(
            selectinload(ChatMessage.sender),
            selectinload(ChatMessage.task)
        )
        
        if chat_type == "private":
            # 私聊消息
            query = query.where(
                or_(
                    and_(ChatMessage.sender_id == user_uuid, ChatMessage.receiver_id == chat_uuid),
                    and_(ChatMessage.sender_id == chat_uuid, ChatMessage.receiver_id == user_uuid)
                )
            )
        else:
            # 群聊消息
            query = query.where(ChatMessage.group_id == chat_uuid)
            
        query = query.where(ChatMessage.is_deleted == False)
        query = query.order_by(desc(ChatMessage.created_at))
        query = query.offset(skip).limit(limit)
        
        result = await db.execute(query)
        messages = result.scalars().all()
        
        return list(reversed(messages))  # 按时间正序返回
        
    @staticmethod
    async def mark_messages_as_read(
        db: AsyncSession,
        message_ids: List[str],
        user_id: str
    ) -> int:
        """标记消息为已读"""
        from uuid import UUID
        
        # 转换消息ID为UUID
        message_uuids = [UUID(mid) if isinstance(mid, str) else mid for mid in message_ids]
        
        # 查询消息
        query = select(ChatMessage).where(
            and_(
                ChatMessage.id.in_(message_uuids),
                ChatMessage.is_deleted == False
            )
        )
        result = await db.execute(query)
        messages = result.scalars().all()
        
        # 确保user_id是字符串（数组中存储字符串）
        user_id_str = str(user_id)
        
        updated_count = 0
        for message in messages:
            if user_id_str not in message.read_by:
                message.read_by.append(user_id_str)
                updated_count += 1
                
        if updated_count > 0:
            await db.commit()
            
            # 发送已读状态更新的WebSocket通知
            try:
                import asyncio
                asyncio.create_task(ChatService._send_read_status_update(db, user_id, message_uuids))
            except Exception as e:
                logger.warning(f"Failed to send read status update notification: {e}")
            
        return updated_count
        
    @staticmethod
    async def recall_message(
        db: AsyncSession,
        message_id: str,
        user_id: str
    ) -> bool:
        """撤回消息"""
        from uuid import UUID
        
        # 确保ID是UUID类型
        message_uuid = UUID(message_id) if isinstance(message_id, str) else message_id
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        
        query = select(ChatMessage).where(
            and_(
                ChatMessage.id == message_uuid,
                ChatMessage.sender_id == user_uuid,
                ChatMessage.is_deleted == False,
                ChatMessage.is_recalled == False
            )
        )
        result = await db.execute(query)
        message = result.scalar_one_or_none()
        
        if not message:
            return False
            
        # 检查是否在可撤回时间内（2分钟）
        time_diff = datetime.now() - message.created_at
        if time_diff.total_seconds() > 120:  # 2分钟
            return False
            
        message.is_recalled = "true"
        message.content = "[消息已撤回]"
        
        await db.commit()
        
        # 发送撤回通知
        await ChatService._send_recall_notification(message)
        
        return True
        
    @staticmethod
    async def create_group(
        db: AsyncSession,
        group_data: GroupCreate,
        owner_id: str
    ) -> ChatGroup:
        """创建群组"""
        # 创建群组
        group = ChatGroup(
            name=group_data.name,
            description=group_data.description,
            owner_id=owner_id
        )
        
        db.add(group)
        await db.flush()  # 获取群组ID
        
        # 添加群主和成员
        all_member_ids = [owner_id] + group_data.member_ids
        unique_member_ids = list(set(all_member_ids))  # 去重
        
        # 查询用户
        query = select(User).where(User.id.in_(unique_member_ids))
        result = await db.execute(query)
        users = result.scalars().all()
        
        # 添加成员关系
        for user in users:
            group.members.append(user)
            
        await db.commit()
        await db.refresh(group)
        
        # 发送群组创建通知
        await ChatService._send_group_created_notification(group)
        
        return group
        
    @staticmethod
    async def get_user_groups(
        db: AsyncSession,
        user_id: str
    ) -> List[ChatGroup]:
        """获取用户加入的所有群组"""
        from uuid import UUID
        from app.models.chat.chat_group import ChatGroupMember
        
        # 确保user_id是UUID类型
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        
        query = select(ChatGroup).join(
            ChatGroupMember, ChatGroup.id == ChatGroupMember.group_id
        ).where(
            and_(
                ChatGroupMember.user_id == user_uuid,
                ChatGroup.is_active == True
            )
        )
        
        result = await db.execute(query)
        groups = result.scalars().unique().all()
        
        return list(groups)
        
    @staticmethod
    async def get_or_create_private_chat(
        db: AsyncSession,
        user_id: str,
        contact_id: str
    ) -> ChatListItem:
        """获取或创建私聊会话"""
        from uuid import UUID
        # 确保ID是UUID类型
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        contact_uuid = UUID(contact_id) if isinstance(contact_id, str) else contact_id
        
        logger.info(f"创建私聊会话: {user_uuid} -> {contact_uuid}")
        
        # 查找是否存在聊天记录
        query = select(ChatMessage).where(
            or_(
                and_(ChatMessage.sender_id == user_uuid, ChatMessage.receiver_id == contact_uuid),
                and_(ChatMessage.sender_id == contact_uuid, ChatMessage.receiver_id == user_uuid)
            )
        ).order_by(desc(ChatMessage.created_at)).limit(1)
        
        result = await db.execute(query)
        last_message = result.scalar_one_or_none()
        
        # 获取联系人信息
        contact_query = select(User).where(User.id == contact_uuid)
        contact_result = await db.execute(contact_query)
        contact = contact_result.scalar_one_or_none()
        
        if not contact:
            raise ValueError("Contact not found")
        
        # 如果没有聊天记录，创建一个初始的系统消息来建立会话
        if not last_message:
            logger.info(f"没有找到现有聊天记录，创建初始会话消息")
            initial_message = ChatMessage(
                sender_id=user_uuid,
                receiver_id=contact_uuid,
                content="开始了聊天",
                message_type=MessageType.TEXT,
                read_by=[str(user_uuid)]  # 发送者默认已读
            )
            
            db.add(initial_message)
            await db.commit()
            await db.refresh(initial_message)
            
            last_message = initial_message
            logger.info(f"成功创建初始会话消息: {initial_message.id}")
        
        # 对于新建的私聊，未读消息数默认为0
        # TODO: 后续完善未读消息计算逻辑
        unread_count = 0
        
        return ChatListItem(
            chat_id=contact_id,
            chat_type="private",
            name=contact.nickname or contact.username or contact.email,
            avatar=None,  # TODO: 处理头像
            last_message=last_message.content if last_message else None,
            last_message_time=last_message.created_at if last_message else None,
            unread_count=unread_count,
            is_pinned=False,
            is_muted=False
        )

    @staticmethod
    async def get_chat_list(
        db: AsyncSession,
        user_id: str
    ) -> List[ChatListItem]:
        """获取用户的聊天列表"""
        from uuid import UUID
        
        chat_items = []
        
        # 确保user_id是UUID类型
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        
        try:
            # 获取私聊列表（基于最近消息）
            # 首先获取所有相关的消息，确保包含用户作为发送者或接收者的所有私聊消息
            all_private_messages_query = select(ChatMessage).where(
                and_(
                    or_(ChatMessage.sender_id == user_uuid, ChatMessage.receiver_id == user_uuid),
                    ChatMessage.group_id.is_(None),
                    ChatMessage.is_deleted == False
                )
            ).order_by(desc(ChatMessage.created_at))
            
            result = await db.execute(all_private_messages_query)
            all_messages = result.scalars().all()  # 使用 scalars().all() 而不是 fetchall()
            
            logger.info(f"用户 {user_uuid} 的所有私聊消息数量: {len(all_messages)}")
            
            # 使用Python逻辑来分组和获取最新消息
            conversation_partners = {}
            for message in all_messages:
                # 确定对方用户ID
                other_user_id = None
                if message.sender_id == user_uuid and message.receiver_id:
                    # 当前用户是发送者，对方是接收者
                    other_user_id = message.receiver_id
                elif message.receiver_id == user_uuid and message.sender_id:
                    # 当前用户是接收者，对方是发送者  
                    other_user_id = message.sender_id
                
                # 只保留最新的消息（因为已按时间倒序排列）
                if other_user_id and str(other_user_id) not in conversation_partners:
                    conversation_partners[str(other_user_id)] = message
                    logger.info(f"添加对话伙伴: {other_user_id}, 最新消息: {message.content[:50]}...")
            
            logger.info(f"找到的对话伙伴数量: {len(conversation_partners)}")
            
            # 为每个对话伙伴创建聊天项
            for other_user_id_str, last_message in conversation_partners.items():
                try:
                    other_user_id = UUID(other_user_id_str)
                    
                    # 获取对方用户信息
                    user_query = select(User).where(User.id == other_user_id)
                    user_result = await db.execute(user_query)
                    other_user = user_result.scalar_one_or_none()
                    
                    if other_user:
                        # 计算未读消息数
                        unread_count = await ChatService._calculate_unread_count(
                            db, user_uuid, other_user_id, "private"
                        )
                        
                        chat_item = ChatListItem(
                            chat_id=str(other_user_id),
                            chat_type="private",
                            name=other_user.nickname or other_user.username or other_user.email,
                            avatar=None,  # TODO: 处理头像
                            last_message=last_message.content,
                            last_message_time=last_message.created_at,
                            unread_count=unread_count,
                            is_pinned=False,
                            is_muted=False
                        )
                        
                        chat_items.append(chat_item)
                        logger.info(f"添加聊天项: {chat_item.name} (ID: {chat_item.chat_id})")
                    else:
                        logger.warning(f"找不到用户信息: {other_user_id}")
                except Exception as e:
                    logger.error(f"处理对话伙伴 {other_user_id_str} 时出错: {e}")
                        
            # 获取群聊列表
            groups = await ChatService.get_user_groups(db, str(user_uuid))
            for group in groups:
                # 获取群组最后一条消息
                last_message_query = select(ChatMessage).where(
                    and_(
                        ChatMessage.group_id == group.id,
                        ChatMessage.is_deleted == False
                    )
                ).order_by(desc(ChatMessage.created_at)).limit(1)
                
                last_message_result = await db.execute(last_message_query)
                last_message = last_message_result.scalar_one_or_none()
                
                # 计算群组未读消息数
                unread_count = await ChatService._calculate_unread_count(
                    db, user_uuid, group.id, "group"
                )
                
                chat_items.append(ChatListItem(
                    chat_id=str(group.id),
                    chat_type="group",
                    name=group.name,
                    avatar=group.avatar,
                    last_message=last_message.content if last_message else None,
                    last_message_time=last_message.created_at if last_message else group.created_at,
                    unread_count=unread_count
                ))
                
            # 按最后消息时间排序
            chat_items.sort(key=lambda x: x.last_message_time or datetime.min, reverse=True)
            
        except Exception as e:
            logger.error(f"Error getting chat list for user {user_id}: {e}")
            # 回滚事务并返回空列表
            try:
                await db.rollback()
            except Exception as rollback_error:
                logger.error(f"Failed to rollback transaction: {rollback_error}")
            chat_items = []
            
        logger.info(f"用户 {user_uuid} 最终聊天列表数量: {len(chat_items)}")
        for item in chat_items:
            logger.info(f"  - {item.name} (ID: {item.chat_id}, Type: {item.chat_type})")
            
        return chat_items
    
    @staticmethod
    async def _calculate_unread_count(
        db: AsyncSession,
        user_id: UUID,
        chat_id: UUID,
        chat_type: str
    ) -> int:
        """计算未读消息数量"""
        try:
            user_id_str = str(user_id)
            
            if chat_type == "private":
                # 私聊：查询对方发给当前用户的未读消息
                # 获取所有相关消息，然后在Python中过滤
                query = select(ChatMessage).where(
                    and_(
                        ChatMessage.sender_id == chat_id,  # 对方发送的
                        ChatMessage.receiver_id == user_id,  # 发给当前用户的
                        ChatMessage.is_deleted == False
                    )
                )
                
                result = await db.execute(query)
                messages = result.scalars().all()
                
                # 在Python中检查未读消息
                unread_count = 0
                for message in messages:
                    # 检查read_by是否为空或者用户ID不在其中
                    read_by_list = message.read_by if message.read_by else []
                    if user_id_str not in read_by_list:
                        unread_count += 1
                        
                logger.debug(f"私聊未读消息详情 - 用户:{user_id}, 对方:{chat_id}, 总消息:{len(messages)}, 未读:{unread_count}")
                return unread_count
            else:
                # 群聊：查询群内其他人发送的未读消息
                query = select(ChatMessage).where(
                    and_(
                        ChatMessage.group_id == chat_id,  # 群聊消息
                        ChatMessage.sender_id != user_id,  # 非当前用户发送的
                        ChatMessage.is_deleted == False
                    )
                )
                
                result = await db.execute(query)
                messages = result.scalars().all()
                
                # 在Python中检查未读消息
                unread_count = 0
                for message in messages:
                    # 检查read_by是否为空或者用户ID不在其中
                    read_by_list = message.read_by if message.read_by else []
                    if user_id_str not in read_by_list:
                        unread_count += 1
                        
                logger.debug(f"群聊未读消息详情 - 用户:{user_id}, 群组:{chat_id}, 总消息:{len(messages)}, 未读:{unread_count}")
                return unread_count
            
        except Exception as e:
            logger.error(f"计算未读消息数失败: {e}")
            return 0
        
    @staticmethod
    async def send_task_reference_message(
        db: AsyncSession,
        task_id: str,
        sender_id: str,
        receiver_id: Optional[str] = None,
        group_id: Optional[str] = None,
        content: Optional[str] = None
    ) -> ChatMessage:
        """发送任务引用消息"""
        # 验证任务存在
        task_query = select(JobTask).where(JobTask.id == task_id)
        task_result = await db.execute(task_query)
        task = task_result.scalar_one_or_none()
        
        if not task:
            raise ValueError("Task not found")
            
        # 创建任务引用消息
        message_data = MessageCreate(
            receiver_id=receiver_id,
            group_id=group_id,
            content=content or f"引用了任务: {task.title}",
            message_type=MessageType.TASK,
            task_id=task_id
        )
        
        return await ChatService.create_message(db, message_data, sender_id)
        
    @staticmethod
    async def notify_task_update(
        db: AsyncSession,
        task_id: str,
        old_status: str,
        new_status: str,
        updated_by: str
    ):
        """通知任务状态更新"""
        # 查询任务
        task_query = select(JobTask).where(JobTask.id == task_id)
        task_result = await db.execute(task_query)
        task = task_result.scalar_one_or_none()
        
        if not task:
            return
            
        # 创建任务更新通知
        notification = TaskUpdateNotification(
            task_id=task_id,
            old_status=old_status,
            new_status=new_status,
            updated_by=updated_by,
            updated_at=datetime.now(),
            message=f"任务 '{task.title}' 状态从 {old_status} 更新为 {new_status}"
        )
        
        # 发送WebSocket通知
        ws_message = WebSocketMessage(
            type="task_update",
            data=notification.dict()
        )
        
        await redis_handler.publish_task_update(task_id, ws_message.dict())
        
    @staticmethod
    async def _send_message_notification(message: ChatMessage):
        """发送消息通知 - 使用Redis发布"""
        import json
        
        # 动态获取发送者信息以避免关系访问问题
        sender_info = {
            "id": str(message.sender_id),
            "name": "用户",  # Default value
            "avatar": ""
        }

        try:
            from app.db.session import async_session
            from sqlalchemy.ext.asyncio import AsyncSession
            from sqlalchemy import select
            
            async with async_session() as db:
                sender_query = select(User).where(User.id == message.sender_id)
                sender_result = await db.execute(sender_query)
                sender = sender_result.scalar_one_or_none()

                if sender:
                    sender_info = {
                        "id": str(sender.id),
                        "name": sender.nickname or sender.username or sender.email,
                        "avatar": ""
                    }
                else:
                    logger.warning(f"Sender user not found for ID: {message.sender_id}")
        except Exception as e:
            logger.error(f"Error fetching sender info for WebSocket notification: {e}")
        
        # 处理文件URL - 为WebSocket通知生成MinIO预签名URL
        file_url = message.file_url
        if file_url and file_url.startswith('/api/v1/chat/files/'):
            try:
                from .file_service import FileService
                # 提取bucket和object信息
                path_parts = file_url.replace('/api/v1/chat/files/', '').split('/', 1)
                if len(path_parts) == 2:
                    bucket_name, object_name = path_parts
                    # 生成MinIO预签名URL
                    presigned_url = await FileService.get_file_url_safe(
                        bucket_name, object_name, str(message.sender_id)
                    )
                    if presigned_url and not presigned_url.startswith('/'):
                        file_url = presigned_url
                        logger.info(f"Generated MinIO presigned URL for WebSocket notification")
            except Exception as e:
                logger.warning(f"Failed to generate presigned URL for WebSocket notification: {e}")
        
        # 如果有引用数据，将消息类型设为 REFERENCE
        display_message_type = message.message_type.value if message.message_type else "text"
        if message.reference_type and message.reference_data:
            display_message_type = "reference"
        
        ws_message = {
            "type": "new_message",
            "data": {
                "id": str(message.id),
                "sender_id": str(message.sender_id),
                "receiver_id": str(message.receiver_id) if message.receiver_id else None,
                "group_id": str(message.group_id) if message.group_id else None,
                "content": message.content,
                "message_type": display_message_type,  # 使用处理后的消息类型
                "file_url": file_url,  # 使用处理后的MinIO预签名URL
                "file_name": message.file_name,
                "file_size": message.file_size,
                "file_type": message.file_type,
                "task_id": str(message.task_id) if message.task_id else None,
                "reference_type": message.reference_type,
                "reference_id": message.reference_id,
                "reference_data": message.reference_data,
                "created_at": message.created_at.isoformat(),
                "sender": sender_info
            }
        }
        
        try:
            from app.core.redis.redis import get_redis
            
            # 在没有request的上下文中使用全局Redis客户端
            try:
                redis_client = await get_redis()
            except RuntimeError:
                # 如果Redis没有初始化，跳过WebSocket通知
                logger.warning("Redis not initialized, skipping WebSocket notification")
                return
            
            if message.receiver_id:
                # 私聊消息 - 通过Redis发布给接收者
                await redis_client.publish(
                    f"chat_notifications:{message.receiver_id}",
                    json.dumps(ws_message)
                )
                # 也发送给发送者，确保多设备同步
                await redis_client.publish(
                    f"chat_notifications:{message.sender_id}",
                    json.dumps(ws_message)
                )
                logger.info(f"Published chat message via Redis to receiver {message.receiver_id} and sender {message.sender_id}")
                
            elif message.group_id:
                # 群聊消息 - 发送给群组中的所有成员
                # TODO: 获取群组成员并逐一发布
                logger.info(f"Group message notification not implemented yet for group {message.group_id}")
            
            # 发送未读消息数更新通知
            await ChatService._send_unread_count_update(message, redis_client)
                
        except Exception as e:
            logger.error(f"Failed to publish chat message notification via Redis: {e}")
    
    @staticmethod
    async def _send_unread_count_update(message: ChatMessage, redis_client):
        """发送未读消息数更新通知"""
        import json
        
        try:
            from app.db.session import async_session
            
            # 计算接收者的新未读消息数
            if message.receiver_id:
                # 私聊消息：计算接收者从发送者的未读消息数
                async with async_session() as db:
                    unread_count = await ChatService._calculate_unread_count(
                        db, message.receiver_id, message.sender_id, "private"
                    )
                    
                    # 发送未读消息数更新通知给接收者
                    unread_update = {
                        "type": "unread_count_update",
                        "data": {
                            "chat_id": str(message.sender_id),  # 对于接收者来说，chatId是发送者的ID
                            "chat_type": "private",
                            "unread_count": unread_count
                        }
                    }
                    
                    await redis_client.publish(
                        f"chat_notifications:{message.receiver_id}",
                        json.dumps(unread_update)
                    )
                    
                    logger.info(f"Published unread count update to receiver {message.receiver_id}: {unread_count}")
                    
            elif message.group_id:
                # 群聊消息：TODO - 需要获取群组成员并计算每个人的未读数
                logger.debug(f"Group unread count update not implemented for group {message.group_id}")
                
        except Exception as e:
            logger.error(f"Failed to send unread count update: {e}")
    
    @staticmethod
    async def _send_read_status_update(db: AsyncSession, user_id: str, message_ids: List):
        """发送已读状态更新通知，重新计算未读消息数"""
        import json
        from uuid import UUID
        
        try:
            from app.core.redis.redis import get_redis
            
            # 获取Redis客户端
            try:
                redis_client = await get_redis()
            except RuntimeError:
                logger.warning("Redis not initialized, skipping read status update notification")
                return
            
            user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
            
            # 查找这些消息涉及的聊天
            query = select(ChatMessage).where(ChatMessage.id.in_(message_ids))
            result = await db.execute(query)
            messages = result.scalars().all()
            
            # 按聊天分组并重新计算未读数
            chat_updates = {}
            for message in messages:
                if message.receiver_id == user_uuid and message.sender_id:
                    # 私聊消息：为当前用户计算来自发送者的未读数
                    chat_key = str(message.sender_id)
                    if chat_key not in chat_updates:
                        new_unread_count = await ChatService._calculate_unread_count(
                            db, user_uuid, message.sender_id, "private"
                        )
                        chat_updates[chat_key] = {
                            "chat_id": chat_key,
                            "chat_type": "private",
                            "unread_count": new_unread_count
                        }
                elif message.group_id:
                    # 群聊消息：为当前用户计算群组未读数
                    chat_key = str(message.group_id)
                    if chat_key not in chat_updates:
                        new_unread_count = await ChatService._calculate_unread_count(
                            db, user_uuid, message.group_id, "group"
                        )
                        chat_updates[chat_key] = {
                            "chat_id": chat_key,
                            "chat_type": "group",
                            "unread_count": new_unread_count
                        }
            
            # 发送更新通知
            for chat_update in chat_updates.values():
                unread_update = {
                    "type": "unread_count_update",
                    "data": chat_update
                }
                
                await redis_client.publish(
                    f"chat_notifications:{user_id}",
                    json.dumps(unread_update)
                )
                
                logger.info(f"Published read status unread count update: {chat_update}")
                
        except Exception as e:
            logger.error(f"Failed to send read status update: {e}")
            
    @staticmethod
    def determine_message_type_from_file(file_type: str, file_name: str) -> MessageType:
        """根据文件类型确定消息类型"""
        # 图片类型
        if file_type.startswith('image/'):
            return MessageType.IMAGE
        
        # 音频类型
        if file_type.startswith('audio/'):
            return MessageType.AUDIO
            
        # 视频类型
        if file_type.startswith('video/'):
            return MessageType.VIDEO
            
        # 其他文件类型
        return MessageType.FILE
            
    @staticmethod
    async def _send_recall_notification(message: ChatMessage):
        """发送撤回通知"""
        ws_message = WebSocketMessage(
            type="message_recalled",
            data={
                "id": str(message.id),
                "sender_id": str(message.sender_id),
                "receiver_id": str(message.receiver_id) if message.receiver_id else None,
                "group_id": str(message.group_id) if message.group_id else None
            }
        )
        
        if message.receiver_id:
            await redis_handler.publish_personal_message(
                str(message.receiver_id),
                ws_message.dict()
            )
        elif message.group_id:
            await redis_handler.publish_group_message(
                str(message.group_id),
                ws_message.dict()
            )
            
    @staticmethod
    async def _send_group_created_notification(group: ChatGroup):
        """发送群组创建通知"""
        ws_message = WebSocketMessage(
            type="group_created",
            data={
                "id": str(group.id),
                "name": group.name,
                "owner_id": str(group.owner_id),
                "created_at": group.created_at.isoformat()
            }
        )
        
        await redis_handler.publish_group_message(str(group.id), ws_message.dict())
        
    @staticmethod
    async def delete_chat(
        db: AsyncSession,
        user_id: str,
        chat_id: str,
        chat_type: str
    ) -> bool:
        """删除聊天记录"""
        from uuid import UUID
        
        # 确保ID是UUID类型
        user_uuid = UUID(user_id) if isinstance(user_id, str) else user_id
        chat_uuid = UUID(chat_id) if isinstance(chat_id, str) else chat_id
        
        logger.info(f"删除聊天记录: user_id={user_uuid}, chat_id={chat_uuid}, chat_type={chat_type}")
        
        try:
            if chat_type == "private":
                # 对于私聊，删除与指定用户的所有消息记录
                query = select(ChatMessage).where(
                    and_(
                        or_(
                            and_(ChatMessage.sender_id == user_uuid, ChatMessage.receiver_id == chat_uuid),
                            and_(ChatMessage.sender_id == chat_uuid, ChatMessage.receiver_id == user_uuid)
                        ),
                        ChatMessage.group_id.is_(None),
                        ChatMessage.is_deleted == False
                    )
                )
                
                result = await db.execute(query)
                messages = result.scalars().all()
                
                # 软删除消息
                for message in messages:
                    message.is_deleted = True
                
                logger.info(f"标记删除了 {len(messages)} 条私聊消息")
                
            elif chat_type == "group":
                # 对于群聊，可以考虑从群组中移除用户或者标记消息为删除
                # 这里我们选择软删除该用户在群组中的所有消息
                query = select(ChatMessage).where(
                    and_(
                        ChatMessage.group_id == chat_uuid,
                        ChatMessage.sender_id == user_uuid,
                        ChatMessage.is_deleted == False
                    )
                )
                
                result = await db.execute(query)
                messages = result.scalars().all()
                
                # 软删除消息
                for message in messages:
                    message.is_deleted = True
                
                logger.info(f"标记删除了 {len(messages)} 条群聊消息")
            else:
                logger.warning(f"不支持的聊天类型: {chat_type}")
                return False
                
            await db.commit()
            return True
            
        except Exception as e:
            logger.error(f"删除聊天记录失败: {e}")
            await db.rollback()
            return False
