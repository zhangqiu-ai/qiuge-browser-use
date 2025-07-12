from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app import crud
from app.api import deps
from app.models import Item, ItemCreate, ItemsPublic, ItemUpdate

router = APIRouter(prefix="/items", tags=["items"])

@router.get("/", response_model=ItemsPublic)
async def read_items(
    session: AsyncSession = Depends(deps.get_session),
    skip: int = 0,
    limit: int = 100,
    current_user: deps.User = Depends(deps.get_current_user)
) -> Any:
    """
    Retrieve items.
    """
    statement = select(Item).offset(skip).limit(limit)
    result = await session.execute(statement)
    items = result.scalars().all()
    return ItemsPublic(data=items, count=len(items))

@router.post("/", response_model=Item)
async def create_item(
    *,
    session: AsyncSession = Depends(deps.get_session),
    item_in: ItemCreate,
    current_user: deps.User = Depends(deps.get_current_user)
) -> Any:
    """
    Create new item.
    """
    item = await crud.create_item(
        session=session, item_in=item_in, owner_id=current_user.id
    )
    return item

@router.put("/{id}", response_model=Item)
async def update_item(
    *,
    session: AsyncSession = Depends(deps.get_session),
    id: UUID,
    item_in: ItemUpdate,
    current_user: deps.User = Depends(deps.get_current_user)
) -> Any:
    """
    Update an item.
    """
    item = await session.get(Item, id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if item.owner_id != current_user.id:
        raise HTTPException(status_code=400, detail="Not enough permissions")
    
    item_data = item_in.model_dump(exclude_unset=True)
    for field, value in item_data.items():
        setattr(item, field, value)
    
    session.add(item)
    await session.commit()
    await session.refresh(item)
    return item

@router.get("/{id}", response_model=Item)
async def read_item(
    *,
    session: AsyncSession = Depends(deps.get_session),
    id: UUID,
    current_user: deps.User = Depends(deps.get_current_user)
) -> Any:
    """
    Get item by ID.
    """
    item = await session.get(Item, id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if item.owner_id != current_user.id:
        raise HTTPException(status_code=400, detail="Not enough permissions")
    return item

@router.delete("/{id}")
async def delete_item(
    *,
    session: AsyncSession = Depends(deps.get_session),
    id: UUID,
    current_user: deps.User = Depends(deps.get_current_user)
) -> Any:
    """
    Delete an item.
    """
    item = await session.get(Item, id)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    if item.owner_id != current_user.id:
        raise HTTPException(status_code=400, detail="Not enough permissions")
    await session.delete(item)
    await session.commit()
    return {"ok": True}
