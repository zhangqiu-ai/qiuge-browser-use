"""文件访问令牌工具"""

import jwt
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from uuid import UUID

from app.core.config import settings

logger = logging.getLogger(__name__)


class FileTokenManager:
    """文件访问令牌管理器"""
    
    @staticmethod
    def create_file_access_token(
        file_path: str,
        user_id: str,
        bucket_name: str,
        object_name: str,
        expires_hours: Optional[int] = None
    ) -> str:
        """
        创建文件访问令牌
        
        Args:
            file_path: 文件路径
            user_id: 用户ID
            bucket_name: 存储桶名称
            object_name: 对象名称
            expires_hours: 过期小时数，默认使用配置值
            
        Returns:
            JWT令牌字符串
        """
        try:
            expires_hours = expires_hours or settings.FILE_ACCESS_TOKEN_EXPIRE_HOURS
            exp_time = datetime.utcnow() + timedelta(hours=expires_hours)
            
            payload = {
                "file_path": file_path,
                "user_id": str(user_id),
                "bucket_name": bucket_name,
                "object_name": object_name,
                "exp": exp_time,
                "iat": datetime.utcnow(),
                "type": "file_access"
            }
            
            token = jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")
            logger.info(f"Created file access token for user {user_id}, file {object_name}")
            
            return token
            
        except Exception as e:
            logger.error(f"Failed to create file access token: {e}")
            raise
    
    @staticmethod
    def verify_file_access_token(token: str) -> Dict[str, Any]:
        """
        验证文件访问令牌
        
        Args:
            token: JWT令牌字符串
            
        Returns:
            令牌载荷字典
            
        Raises:
            jwt.ExpiredSignatureError: 令牌已过期
            jwt.InvalidTokenError: 令牌无效
        """
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
            
            # 验证令牌类型
            if payload.get("type") != "file_access":
                raise jwt.InvalidTokenError("Invalid token type")
            
            logger.info(f"Verified file access token for user {payload.get('user_id')}")
            return payload
            
        except jwt.ExpiredSignatureError:
            logger.warning("File access token expired")
            raise
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid file access token: {e}")
            raise
        except Exception as e:
            logger.error(f"Error verifying file access token: {e}")
            raise
    
    @staticmethod
    def can_user_access_file(user_id: str, file_user_id: str, file_path: str) -> bool:
        """
        检查用户是否有访问文件的权限
        
        Args:
            user_id: 当前用户ID
            file_user_id: 文件所有者ID
            file_path: 文件路径
            
        Returns:
            是否有访问权限
        """
        try:
            # 确保ID格式统一
            user_uuid = str(UUID(user_id)) if user_id else None
            file_owner_uuid = str(UUID(file_user_id)) if file_user_id else None
            
            # 基本权限检查：文件所有者总是可以访问
            if user_uuid == file_owner_uuid:
                return True
            
            # TODO: 这里可以添加更复杂的权限逻辑
            # 例如：群组文件权限、共享文件权限等
            
            # 检查文件路径是否包含用户ID（基于文件路径的权限检查）
            if user_uuid and user_uuid in file_path:
                return True
            
            logger.warning(f"User {user_id} denied access to file {file_path} owned by {file_user_id}")
            return False
            
        except Exception as e:
            logger.error(f"Error checking file access permission: {e}")
            return False
    
    @staticmethod
    def extract_user_from_path(object_name: str) -> Optional[str]:
        """
        从对象路径中提取用户ID
        
        Args:
            object_name: MinIO对象名称（如：user_id/2024/01/01/filename.jpg）
            
        Returns:
            用户ID或None
        """
        try:
            # 假设文件路径格式为: user_id/year/month/day/filename.ext
            parts = object_name.split('/')
            if len(parts) >= 1:
                potential_user_id = parts[0]
                # 验证是否为有效的UUID格式
                try:
                    UUID(potential_user_id)
                    return potential_user_id
                except ValueError:
                    pass
            
            return None
            
        except Exception as e:
            logger.error(f"Error extracting user from path {object_name}: {e}")
            return None
