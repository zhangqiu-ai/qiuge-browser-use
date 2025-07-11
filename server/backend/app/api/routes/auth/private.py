from typing import Any

from fastapi import APIRouter, Depends
from sqlmodel.ext.asyncio.session import AsyncSession

from app.api import deps
from app.models import Message, User

router = APIRouter(prefix="/private", tags=["private"])

@router.get("/", response_model=Message)
async def get_private(
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session)
) -> Any:
    """
    Test private route
    """
    return Message(message="Hello World")
