"""
权限同步服务
负责在系统启动时将 types.py 中定义的权限完整同步到数据库
"""

from typing import List, Set, Dict
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.models.role.types import Permission, RoleType, DEFAULT_ROLE_PERMISSIONS, PERMISSION_DESCRIPTIONS
from app.models.role.role import Role
from app.models.user import User
from app.my_logger import log


class PermissionSyncService:
    """权限同步服务类"""
    
    @staticmethod
    async def sync_all_permissions(session: AsyncSession, strict: bool = True) -> Dict[str, int]:
        """
        完整同步所有权限到数据库
        
        Args:
            session: 数据库会话
            strict: 是否严格模式（True: 覆盖现有权限，False: 只追加新权限）
            
        Returns:
            统计信息字典，包含创建和更新的数量
        """
        stats = {
            "roles_created": 0,
            "roles_updated": 0,
            "users_updated": 0,
            "permissions_synced": len(Permission)
        }
        
        # 1. 确保所有权限都被定义
        await PermissionSyncService._log_permission_info()
        
        # 2. 同步角色权限
        role_stats = await PermissionSyncService._sync_roles(session, strict)
        stats["roles_created"] = role_stats["created"]
        stats["roles_updated"] = role_stats["updated"]
        
        # 3. 同步用户权限
        user_stats = await PermissionSyncService._sync_user_permissions(session)
        stats["users_updated"] = user_stats["updated"]
        
        await session.commit()
        return stats
    
    @staticmethod
    async def _log_permission_info():
        """记录权限信息到日志"""
        all_permissions = [perm.value for perm in Permission]
        log.info(f"Total permissions defined: {len(all_permissions)}")
        log.debug(f"Permissions: {all_permissions}")
    
    @staticmethod
    async def _sync_roles(session: AsyncSession, strict: bool) -> Dict[str, int]:
        """
        同步角色权限
        
        Args:
            session: 数据库会话
            strict: 严格模式标志
            
        Returns:
            创建和更新的角色数量统计
        """
        stats = {"created": 0, "updated": 0}
        
        for role_type in RoleType:
            role = await Role.get_by_name(session, role_type)
            default_permissions = [perm.value for perm in DEFAULT_ROLE_PERMISSIONS[role_type]]
            
            if not role:
                # 创建新角色
                role = Role(
                    name=role_type.value,
                    description=f"{role_type.value} role - {PermissionSyncService._get_role_description(role_type)}",
                    permissions=default_permissions,
                )
                session.add(role)
                stats["created"] += 1
                log.info(f"Created new role: {role_type.value} with {len(default_permissions)} permissions")
            else:
                # 更新现有角色
                if strict:
                    # 严格模式：完全覆盖权限
                    role.set_permissions(default_permissions)
                    stats["updated"] += 1
                    log.info(f"Updated role '{role_type.value}' with {len(default_permissions)} permissions (strict mode)")
                else:
                    # 非严格模式：只追加新权限
                    existing_permissions = set(role.permissions or [])
                    new_permissions = set(default_permissions)
                    
                    # 找出需要添加的权限
                    permissions_to_add = new_permissions - existing_permissions
                    
                    if permissions_to_add:
                        current_permissions = list(existing_permissions)
                        current_permissions.extend(list(permissions_to_add))
                        role.set_permissions(current_permissions)
                        stats["updated"] += 1
                        log.info(f"Added {len(permissions_to_add)} new permissions to role '{role_type.value}'")
                    else:
                        log.debug(f"No new permissions to add for role '{role_type.value}'")
        
        return stats
    
    @staticmethod
    async def _sync_user_permissions(session: AsyncSession) -> Dict[str, int]:
        """
        初始化用户扩展权限字段（不包含角色权限）
        权限获取策略：
        - 角色权限通过 user.role.permissions 获取
        - 扩展权限存储在 user.permissions 字段中
        - API返回时合并两者
        
        Args:
            session: 数据库会话
            
        Returns:
            更新的用户数量统计
        """
        stats = {"updated": 0}
        
        # 获取所有用户
        statement = select(User)
        result = await session.exec(statement)
        users = result.all()
        
        log.info(f"Checking {len(users)} users for permissions initialization")
        
        for user in users:
            # 只确保用户的扩展权限字段已初始化
            if user.permissions is None:
                user.permissions = []
                session.add(user)
                stats["updated"] += 1
                log.debug(f"Initialized empty permissions list for user {user.id}")
            
            # 如果用户的permissions字段包含了角色权限，需要清理
            if user.role and user.role.permissions and user.permissions:
                role_permissions = set(user.role.permissions or [])
                user_permissions = set(user.permissions or [])
                
                # 移除用户权限中与角色权限重叠的部分（清理历史数据）
                overlapping_permissions = user_permissions & role_permissions
                if overlapping_permissions:
                    # 只保留非角色权限作为扩展权限
                    user.permissions = list(user_permissions - role_permissions)
                    session.add(user)
                    stats["updated"] += 1
                    log.info(f"Cleaned up overlapping permissions for user {user.id}: removed {len(overlapping_permissions)} role permissions")
        
        if stats["updated"] > 0:
            log.info(f"Updated permissions for {stats['updated']} users")
        
        return stats
    
    @staticmethod
    def _get_role_description(role_type: RoleType) -> str:
        """获取角色描述"""
        descriptions = {
            RoleType.SUPERADMIN: "拥有系统所有权限的超级管理员",
            RoleType.ADMIN: "拥有管理权限的系统管理员", 
            RoleType.USER: "普通业务用户",
            RoleType.GUEST: "访客用户，仅有基础查看权限"
        }
        return descriptions.get(role_type, f"{role_type.value} 角色")
    
    @staticmethod
    async def validate_permissions(session: AsyncSession) -> Dict[str, List[str]]:
        """
        验证数据库中的权限完整性
        
        Returns:
            验证结果，包含缺失和无效的权限
        """
        # 获取所有有效权限
        valid_permissions = {perm.value for perm in Permission}
        
        # 检查角色权限
        statement = select(Role)
        result = await session.exec(statement)
        roles = result.all()
        
        invalid_permissions = set()
        missing_roles = []
        
        # 检查角色权限完整性
        for role in roles:
            role_permissions = set(role.permissions or [])
            invalid_in_role = role_permissions - valid_permissions
            if invalid_in_role:
                invalid_permissions.update(invalid_in_role)
                log.warning(f"Role '{role.name}' has invalid permissions: {invalid_in_role}")
        
        # 检查是否缺少默认角色
        existing_role_names = {role.name for role in roles}
        expected_role_names = {role_type.value for role_type in RoleType}
        missing_role_names = expected_role_names - existing_role_names
        
        if missing_role_names:
            missing_roles.extend(missing_role_names)
            log.warning(f"Missing default roles: {missing_role_names}")
        
        return {
            "invalid_permissions": list(invalid_permissions),
            "missing_roles": missing_roles,
            "valid_permissions_count": len(valid_permissions)
        }