import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep, get_current_user
from app.models import User
from .schemas import (
    MessageCreate,
    MessagePublic,
    MessagesPublic,
    MarkAsReadRequest,
    TaskMessageCreate,
    FileUploadResponse,
)
from .service import ChatService
from .file_service import FileService
from app.core.logger import log

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/", response_model=MessagePublic)
async def create_message(
    message_data: MessageCreate,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user),
):
    """创建消息"""
    try:
        # 验证接收者
        if not message_data.receiver_id and not message_data.group_id:
            raise HTTPException(status_code=400, detail="必须指定接收者或群组")

        if message_data.receiver_id and message_data.group_id:
            raise HTTPException(status_code=400, detail="不能同时指定接收者和群组")

        message = await ChatService.create_message(db, message_data, current_user.id)

        # 处理文件URL - 为新创建的消息生成MinIO预签名URL
        file_url = message.file_url
        if file_url and file_url.startswith('/api/v1/chat/files/'):
            try:
                # 提取bucket和object信息
                path_parts = file_url.replace('/api/v1/chat/files/', '').split('/', 1)
                if len(path_parts) == 2:
                    bucket_name, object_name = path_parts
                    # 生成MinIO预签名URL
                    presigned_url = await FileService.get_file_url_safe(
                        bucket_name, object_name, str(current_user.id)
                    )
                    if presigned_url and not presigned_url.startswith('/'):
                        file_url = presigned_url
                        logger.info(f"Generated MinIO presigned URL for new message")
            except Exception as e:
                logger.warning(f"Failed to generate presigned URL for new message: {e}")

        # 如果有引用数据，将消息类型设为 REFERENCE
        display_message_type = message.message_type
        if message.reference_type and message.reference_data:
            display_message_type = "reference"

        return MessagePublic(
            id=str(message.id),
            sender_id=str(message.sender_id),
            receiver_id=str(message.receiver_id) if message.receiver_id else None,
            group_id=str(message.group_id) if message.group_id else None,
            content=message.content,
            message_type=display_message_type,
            file_url=file_url,  # 使用处理后的URL
            file_name=message.file_name,
            file_size=message.file_size,
            file_type=message.file_type,
            task_id=str(message.task_id) if message.task_id else None,
            reference_type=message.reference_type,
            reference_id=message.reference_id,
            reference_data=message.reference_data,
            read_by=message.read_by or [],
            is_deleted=bool(message.is_deleted),
            is_recalled=bool(message.is_recalled),
            created_at=message.created_at,
            updated_at=message.updated_at,
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{chat_id}", response_model=MessagesPublic)
async def get_messages(
    chat_id: str,
    session: AsyncSessionDep,
    chat_type: str = Query(..., regex="^(private|group)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
):
    """获取聊天消息"""
    try:
        messages = await ChatService.get_messages(
            session, current_user.id, chat_id, chat_type, skip, limit
        )

        message_list = []
        for message in messages:
            # 构建发送者信息
            sender_info = None
            if message.sender:
                sender_info = {
                    "id": str(message.sender.id),
                    "username": message.sender.username,
                    "nickname": message.sender.nickname,
                    "email": message.sender.email,
                }

            # 构建任务信息
            task_info = None
            if message.task:
                task_info = {
                    "id": str(message.task.id),
                    "title": message.task.title,
                    "status": message.task.status,
                    "priority": message.task.priority,
                }

            # 处理文件URL - 生成MinIO预签名URL供前端直接访问
            file_url = message.file_url
            if file_url and file_url.startswith('/api/v1/chat/files/'):
                try:
                    # 提取bucket和object信息
                    path_parts = file_url.replace('/api/v1/chat/files/', '').split('/', 1)
                    if len(path_parts) == 2:
                        bucket_name, object_name = path_parts
                        # 直接生成MinIO预签名URL，让前端能直接访问
                        try:
                            presigned_url = await FileService.get_file_url_safe(
                                bucket_name, object_name, str(current_user.id)
                            )
                            if presigned_url and not presigned_url.startswith('/'):
                                file_url = presigned_url
                                logger.info(f"Successfully generated MinIO presigned URL for user {current_user.id}")
                        except Exception as e:
                            logger.warning(f"Failed to generate presigned URL: {e}")
                except Exception as e:
                    logger.warning(f"Failed to process file URL {file_url}: {e}")

            log.success(f"=====================================file_url: {file_url}")

            # 如果有引用数据，将消息类型设为 REFERENCE
            display_message_type = message.message_type
            if message.reference_type and message.reference_data:
                display_message_type = "reference"

            message_list.append(
                MessagePublic(
                    id=str(message.id),
                    sender_id=str(message.sender_id),
                    receiver_id=str(message.receiver_id) if message.receiver_id else None,
                    group_id=str(message.group_id) if message.group_id else None,
                    content=message.content,
                    message_type=display_message_type,
                    file_url=file_url,  # 使用处理后的URL
                    file_name=message.file_name,
                    file_size=message.file_size,
                    file_type=message.file_type,
                    task_id=str(message.task_id) if message.task_id else None,
                    reference_type=message.reference_type,
                    reference_id=message.reference_id,
                    reference_data=message.reference_data,
                    read_by=message.read_by or [],
                    is_deleted=bool(message.is_deleted),
                    is_recalled=bool(message.is_recalled),
                    created_at=message.created_at,
                    updated_at=message.updated_at,
                    sender=sender_info,
                    task=task_info,
                )
            )

        return MessagesPublic(data=message_list, count=len(message_list))

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/mark-read")
async def mark_messages_as_read(
    request: MarkAsReadRequest,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user),
):
    """标记消息为已读"""
    try:
        updated_count = await ChatService.mark_messages_as_read(
            db, request.message_ids, current_user.id
        )

        return {"message": f"标记了 {updated_count} 条消息为已读"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{message_id}/recall")
async def recall_message(
    message_id: str, db: AsyncSessionDep, current_user: User = Depends(get_current_user)
):
    """撤回消息"""
    try:
        success = await ChatService.recall_message(db, message_id, current_user.id)

        if not success:
            raise HTTPException(status_code=400, detail="无法撤回该消息")

        return {"message": "消息已撤回"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/upload-file", response_model=FileUploadResponse)
async def upload_file(
    file: UploadFile = File(...), current_user: User = Depends(get_current_user)
):
    """上传聊天文件"""
    try:
        file_info = await FileService.upload_chat_file(file, str(current_user.id))

        return FileUploadResponse(
            file_url=file_info["file_url"],
            file_name=file_info["file_name"],
            file_size=file_info["file_size"],
            file_type=file_info["file_type"],
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/send-file", response_model=MessagePublic)
async def send_file_message(
    db: AsyncSessionDep,
    file: UploadFile = File(...),
    receiver_id: Optional[str] = Form(None),
    group_id: Optional[str] = Form(None),
    content: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user)
):
    """发送文件消息（上传文件并创建消息）"""
    try:
        # 验证接收者
        if not receiver_id and not group_id:
            raise HTTPException(status_code=400, detail="必须指定接收者或群组")

        if receiver_id and group_id:
            raise HTTPException(status_code=400, detail="不能同时指定接收者和群组")

        # 上传文件到MinIO
        file_info = await FileService.upload_chat_file(file, str(current_user.id))
        
        # 根据文件类型确定消息类型
        message_type = ChatService.determine_message_type_from_file(
            file_info["file_type"], 
            file_info["file_name"]
        )
        
        # 创建文件消息
        message_data = MessageCreate(
            receiver_id=receiver_id,
            group_id=group_id,
            content=content or f"发送了文件: {file_info['file_name']}",
            message_type=message_type,
            file_url=file_info["file_url"],
            file_name=file_info["file_name"],
            file_size=file_info["file_size"],
            file_type=file_info["file_type"],
        )
        
        message = await ChatService.create_message(db, message_data, str(current_user.id))

        # 处理文件URL - 为新创建的消息生成MinIO预签名URL
        file_url = message.file_url
        if file_url and file_url.startswith('/api/v1/chat/files/'):
            try:
                # 提取bucket和object信息
                path_parts = file_url.replace('/api/v1/chat/files/', '').split('/', 1)
                if len(path_parts) == 2:
                    bucket_name, object_name = path_parts
                    # 生成MinIO预签名URL
                    presigned_url = await FileService.get_file_url_safe(
                        bucket_name, object_name, str(current_user.id)
                    )
                    if presigned_url and not presigned_url.startswith('/'):
                        file_url = presigned_url
                        logger.info(f"Generated MinIO presigned URL for send-file message")
            except Exception as e:
                logger.warning(f"Failed to generate presigned URL for send-file message: {e}")

        return MessagePublic(
            id=str(message.id),
            sender_id=str(message.sender_id),
            receiver_id=str(message.receiver_id) if message.receiver_id else None,
            group_id=str(message.group_id) if message.group_id else None,
            content=message.content,
            message_type=message.message_type,
            file_url=file_url,  # 使用处理后的URL
            file_name=message.file_name,
            file_size=message.file_size,
            file_type=message.file_type,
            task_id=str(message.task_id) if message.task_id else None,
            reference_type=message.reference_type,
            reference_id=message.reference_id,
            reference_data=message.reference_data,
            read_by=message.read_by or [],
            is_deleted=bool(message.is_deleted),
            is_recalled=bool(message.is_recalled),
            created_at=message.created_at,
            updated_at=message.updated_at,
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/task-reference", response_model=MessagePublic)
async def send_task_reference(
    request: TaskMessageCreate,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user),
):
    """发送任务引用消息"""
    try:
        if not request.receiver_id and not request.group_id:
            raise HTTPException(status_code=400, detail="必须指定接收者或群组")

        message = await ChatService.send_task_reference_message(
            db,
            request.task_id,
            current_user.id,
            request.receiver_id,
            request.group_id,
            request.content,
        )

        return MessagePublic(
            id=str(message.id),
            sender_id=str(message.sender_id),
            receiver_id=str(message.receiver_id) if message.receiver_id else None,
            group_id=str(message.group_id) if message.group_id else None,
            content=message.content,
            message_type=message.message_type,
            task_id=str(message.task_id) if message.task_id else None,
            reference_type=message.reference_type,
            reference_id=message.reference_id,
            reference_data=message.reference_data,
            read_by=message.read_by or [],
            is_deleted=bool(message.is_deleted),
            is_recalled=bool(message.is_recalled),
            created_at=message.created_at,
            updated_at=message.updated_at,
        )

    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))



