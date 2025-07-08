from typing import Any
from app.api import deps
from app.api.routes.user.users import convert_to_user_public
from app.models.user import User
from fastapi import APIRouter, Depends
from sqlmodel.ext.asyncio.session import AsyncSession

router = APIRouter(prefix="/system", tags=["system"])


@router.get("/status")
async def read_system_status(
    current_user: User = Depends(deps.get_current_user),
    session: AsyncSession = Depends(deps.get_session),
) -> Any:
    """
    Get system status.
    """
    return {"status": "ok"}