from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep, get_current_user
from app.models import User
from .schemas import ChatListPublic
from .service import ChatService

router = APIRouter()


@router.get("/", response_model=ChatListPublic)
async def get_chat_list(
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """获取用户的聊天列表"""
    try:
        chat_items = await ChatService.get_chat_list(db, current_user.id)
        
        return ChatListPublic(data=chat_items, count=len(chat_items))
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
