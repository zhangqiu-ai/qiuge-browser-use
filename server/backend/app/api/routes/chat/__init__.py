from fastapi import APIRouter

from .messages import router as messages_router
from .groups import router as groups_router
from .chats import router as chats_router
from .websocket import router as websocket_router
from .files import router as files_router

router = APIRouter()

# 聊天消息
router.include_router(messages_router, prefix="/messages", tags=["聊天消息"])

# 群组管理
router.include_router(groups_router, prefix="/groups", tags=["群组管理"])

# 聊天列表
router.include_router(chats_router, prefix="/chats", tags=["聊天列表"])

# WebSocket
router.include_router(websocket_router, tags=["WebSocket"])

# 文件服务
router.include_router(files_router, prefix="/files", tags=["文件服务"])


