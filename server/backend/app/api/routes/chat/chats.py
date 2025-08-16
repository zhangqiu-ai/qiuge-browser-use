from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep, get_current_user
from app.models import User
from .schemas import ChatListPublic, PrivateChatCreate, ChatItemPublic
from .service import ChatService

router = APIRouter()


@router.get("/", response_model=ChatListPublic)
async def get_chat_list(
    db: AsyncSessionDep, current_user: User = Depends(get_current_user)
):
    """获取用户的聊天列表"""
    try:
        chat_items = await ChatService.get_chat_list(db, current_user.id)

        return ChatListPublic(data=chat_items, count=len(chat_items))

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/private", response_model=ChatItemPublic)
async def create_private_chat(
    chat_data: PrivateChatCreate,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user),
):
    """创建或获取私聊会话"""
    try:
        # 验证目标用户存在
        from sqlalchemy import select
        from app.models import User as UserModel

        target_user_query = select(UserModel).where(
            UserModel.id == chat_data.contact_id
        )
        target_user_result = await db.execute(target_user_query)
        target_user = target_user_result.scalar_one_or_none()

        if not target_user:
            raise HTTPException(status_code=404, detail="目标用户不存在")

        if target_user.id == current_user.id:
            raise HTTPException(status_code=400, detail="不能与自己创建私聊")

        # 创建或获取聊天项
        chat_item = await ChatService.get_or_create_private_chat(
            db, current_user.id, chat_data.contact_id
        )

        return ChatItemPublic(
            chat_id=chat_item.chat_id,
            chat_type=chat_item.chat_type,
            name=chat_item.name,
            avatar=chat_item.avatar,
            last_message=chat_item.last_message,
            last_message_time=chat_item.last_message_time,
            unread_count=chat_item.unread_count,
            is_pinned=chat_item.is_pinned,
            is_muted=chat_item.is_muted,
        )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
