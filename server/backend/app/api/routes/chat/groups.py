from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.api.deps import AsyncSessionDep, get_current_user
from app.models import User
from .schemas import (
    GroupCreate, GroupUpdate, GroupPublic, GroupsPublic,
    GroupMemberAdd, GroupMemberRemove
)
from .service import ChatService

router = APIRouter()


@router.post("/", response_model=GroupPublic)
async def create_group(
    group_data: GroupCreate,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """创建群组"""
    try:
        group = await ChatService.create_group(session, group_data, current_user.id)
        
        # 手动查询成员信息，避免relationship加载问题
        from app.models.chat.chat_group import ChatGroupMember
        
        members_query = (
            select(User)
            .join(ChatGroupMember, User.id == ChatGroupMember.user_id)
            .where(ChatGroupMember.group_id == group.id)
        )
        members_result = await session.execute(members_query)
        members = members_result.scalars().all()
        
        # 构建成员信息
        members_info = []
        for member in members:
            members_info.append({
                "id": str(member.id),
                "username": member.username,
                "nickname": member.nickname,
                "email": member.email
            })
        
        return GroupPublic(
            id=str(group.id),
            name=group.name,
            description=group.description,
            avatar=group.avatar,
            owner_id=str(group.owner_id),
            max_members=int(group.max_members),
            is_public=group.is_public,
            allow_invite=group.allow_invite,
            is_active=group.is_active,
            created_at=group.created_at,
            updated_at=group.updated_at,
            members=members_info,
            member_count=len(members_info)
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/", response_model=GroupsPublic)
async def get_user_groups(
    session: AsyncSessionDep,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user)
):
    """获取用户加入的群组"""
    try:
        groups = await ChatService.get_user_groups(session, current_user.id)
        
        # 应用分页
        paginated_groups = groups[skip:skip + limit]
        
        group_list = []
        for group in paginated_groups:
            # 构建成员信息
            members_info = []
            for member in group.members:
                members_info.append({
                    "id": member.id,
                    "username": member.username,
                    "nickname": member.nickname,
                    "email": member.email
                })
            
            group_list.append(GroupPublic(
                id=group.id,
                name=group.name,
                description=group.description,
                avatar=group.avatar,
                owner_id=group.owner_id,
                max_members=int(group.max_members),
                is_public=group.is_public == "true",
                allow_invite=group.allow_invite == "true",
                is_active=group.is_active == "true",
                created_at=group.created_at,
                updated_at=group.updated_at,
                members=members_info,
                member_count=len(members_info)
            ))
            
        return GroupsPublic(data=group_list, count=len(groups))
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{group_id}", response_model=GroupPublic)
async def get_group(
    group_id: str,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """获取群组详情"""
    try:
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        from app.models import ChatGroup
        
        # 查询群组
        query = select(ChatGroup).options(
            selectinload(ChatGroup.members),
            selectinload(ChatGroup.owner)
        ).where(ChatGroup.id == group_id)
        
        result = await session.execute(query)
        group = result.scalar_one_or_none()
        
        if not group:
            raise HTTPException(status_code=404, detail="群组不存在")
        
        # 检查用户是否是群组成员
        is_member = any(member.id == current_user.id for member in group.members)
        if not is_member:
            raise HTTPException(status_code=403, detail="无权限访问该群组")
        
        # 构建成员信息
        members_info = []
        for member in group.members:
            members_info.append({
                "id": member.id,
                "username": member.username,
                "nickname": member.nickname,
                "email": member.email
            })
        
        return GroupPublic(
            id=group.id,
            name=group.name,
            description=group.description,
            avatar=group.avatar,
            owner_id=group.owner_id,
            max_members=int(group.max_members),
            is_public=group.is_public,
            allow_invite=group.allow_invite,
            is_active=group.is_active,
            created_at=group.created_at,
            updated_at=group.updated_at,
            members=members_info,
            member_count=len(members_info)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{group_id}", response_model=GroupPublic)
async def update_group(
    group_id: str,
    group_data: GroupUpdate,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """更新群组信息"""
    try:
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        from app.models import ChatGroup
        
        # 查询群组
        query = select(ChatGroup).options(
            selectinload(ChatGroup.members)
        ).where(ChatGroup.id == group_id)
        
        result = await session.execute(query)
        group = result.scalar_one_or_none()
        
        if not group:
            raise HTTPException(status_code=404, detail="群组不存在")
        
        # 检查权限（只有群主可以更新）
        if group.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="只有群主可以更新群组信息")
        
        # 更新群组信息
        if group_data.name is not None:
            group.name = group_data.name
        if group_data.description is not None:
            group.description = group_data.description
        if group_data.avatar is not None:
            group.avatar = group_data.avatar
            
        await session.commit()
        await session.refresh(group)
        
        # 构建成员信息
        members_info = []
        for member in group.members:
            members_info.append({
                "id": member.id,
                "username": member.username,
                "nickname": member.nickname,
                "email": member.email
            })
        
        return GroupPublic(
            id=group.id,
            name=group.name,
            description=group.description,
            avatar=group.avatar,
            owner_id=group.owner_id,
            max_members=int(group.max_members),
            is_public=group.is_public,
            allow_invite=group.allow_invite,
            is_active=group.is_active,
            created_at=group.created_at,
            updated_at=group.updated_at,
            members=members_info,
            member_count=len(members_info)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{group_id}/members")
async def add_group_members(
    group_id: str,
    request: GroupMemberAdd,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """添加群组成员"""
    try:
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        from app.models import ChatGroup, User as UserModel
        
        # 查询群组
        query = select(ChatGroup).options(
            selectinload(ChatGroup.members)
        ).where(ChatGroup.id == group_id)
        
        result = await session.execute(query)
        group = result.scalar_one_or_none()
        
        if not group:
            raise HTTPException(status_code=404, detail="群组不存在")
        
        # 检查权限（群主或开放邀请）
        is_owner = group.owner_id == current_user.id
        allow_invite = group.allow_invite
        is_member = any(member.id == current_user.id for member in group.members)
        
        if not is_owner and not (allow_invite and is_member):
            raise HTTPException(status_code=403, detail="无权限添加成员")
        
        # 查询要添加的用户
        user_query = select(UserModel).where(UserModel.id.in_(request.user_ids))
        user_result = await session.execute(user_query)
        users_to_add = user_result.scalars().all()
        
        if len(users_to_add) != len(request.user_ids):
            raise HTTPException(status_code=400, detail="部分用户不存在")
        
        # 检查成员数量限制
        current_member_count = len(group.members)
        max_members = int(group.max_members)
        new_member_count = len([user for user in users_to_add 
                               if user.id not in [m.id for m in group.members]])
        
        if current_member_count + new_member_count > max_members:
            raise HTTPException(status_code=400, detail="超过群组成员数量限制")
        
        # 添加成员
        added_count = 0
        for user in users_to_add:
            if user.id not in [m.id for m in group.members]:
                group.members.append(user)
                added_count += 1
        
        await session.commit()
        
        return {"message": f"成功添加 {added_count} 个成员"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{group_id}/members")
async def remove_group_members(
    group_id: str,
    request: GroupMemberRemove,
    session: AsyncSessionDep,
    current_user: User = Depends(get_current_user)
):
    """移除群组成员"""
    try:
        from sqlalchemy import select
        from sqlalchemy.orm import selectinload
        from app.models import ChatGroup
        
        # 查询群组
        query = select(ChatGroup).options(
            selectinload(ChatGroup.members)
        ).where(ChatGroup.id == group_id)
        
        result = await session.execute(query)
        group = result.scalar_one_or_none()
        
        if not group:
            raise HTTPException(status_code=404, detail="群组不存在")
        
        # 检查权限（只有群主可以移除成员）
        if group.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="只有群主可以移除成员")
        
        # 不能移除群主
        if current_user.id in request.user_ids:
            raise HTTPException(status_code=400, detail="群主不能移除自己")
        
        # 移除成员
        removed_count = 0
        group.members = [member for member in group.members 
                        if member.id not in request.user_ids or removed_count < len(request.user_ids)]
        
        for member in group.members[:]:
            if member.id in request.user_ids:
                group.members.remove(member)
                removed_count += 1
        
        await session.commit()
        
        return {"message": f"成功移除 {removed_count} 个成员"}
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
