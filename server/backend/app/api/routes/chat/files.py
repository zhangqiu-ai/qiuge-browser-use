"""文件访问路由"""

import logging
from typing import Optional

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AsyncSessionDep, get_current_user_optional
from app.models import User
from app.utils.file_tokens import FileTokenManager
from app.utils.file_permissions import FilePermissionManager
from .file_service import FileService

logger = logging.getLogger(__name__)

router = APIRouter()


@router.get("/{bucket_name}/{object_name:path}")
async def get_file(
    request: Request,
    bucket_name: str,
    object_name: str,
    db: AsyncSessionDep,
    token: Optional[str] = Query(None, description="文件访问令牌"),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """
    获取文件内容（代理访问）
    
    支持两种验证方式：
    1. 通过token参数传递文件访问令牌
    2. 通过用户身份验证 + 权限检查
    """
    try:
        user_id = None
        verified_access = False
        
        # 方式1: 验证文件访问令牌
        if token:
            try:
                payload = FileTokenManager.verify_file_access_token(token)
                
                # 验证令牌中的文件路径是否匹配
                expected_path = f"{bucket_name}/{object_name}"
                if payload.get("file_path") != expected_path:
                    raise HTTPException(status_code=403, detail="令牌文件路径不匹配")
                
                if payload.get("bucket_name") != bucket_name:
                    raise HTTPException(status_code=403, detail="令牌存储桶不匹配")
                
                if payload.get("object_name") != object_name:
                    raise HTTPException(status_code=403, detail="令牌对象名不匹配")
                
                user_id = payload.get("user_id")
                verified_access = True
                logger.info(f"File access verified via token for user {user_id}")
                
            except jwt.ExpiredSignatureError:
                raise HTTPException(status_code=401, detail="文件访问令牌已过期")
            except jwt.InvalidTokenError:
                raise HTTPException(status_code=401, detail="无效的文件访问令牌")
            except Exception as e:
                logger.error(f"Token verification error: {e}")
                raise HTTPException(status_code=401, detail="令牌验证失败")
        
        # 方式2: 用户身份验证 + 完整权限检查
        elif current_user:
            user_id = str(current_user.id)
            
            # 使用完整的权限检查系统
            has_permission = await FilePermissionManager.can_user_access_file(
                db, user_id, bucket_name, object_name
            )
            
            if has_permission:
                verified_access = True
                logger.info(f"File access verified via user authentication for user {user_id}")
            else:
                logger.warning(f"User {user_id} denied access to file {object_name}")
                raise HTTPException(status_code=403, detail="没有访问此文件的权限")
        
        # 如果两种验证方式都失败
        if not verified_access:
            raise HTTPException(status_code=401, detail="需要身份验证或有效的访问令牌")
        
        # 获取文件元数据
        try:
            metadata = await FileService.get_file_metadata(bucket_name, object_name)
        except HTTPException as e:
            if e.status_code == 404:
                raise HTTPException(status_code=404, detail="文件不存在")
            raise
        
        # 获取文件内容
        content = await FileService.get_file_content(bucket_name, object_name)
        
        # 设置响应头
        headers = {
            "Content-Length": str(len(content)),
            "Content-Type": metadata.get("content_type", "application/octet-stream"),
            "Cache-Control": "private, max-age=3600",  # 1小时缓存
            "ETag": metadata.get("etag", ""),
        }
        
        # 支持范围请求（用于大文件流式传输）
        range_header = request.headers.get("Range")
        if range_header:
            # 简单的范围请求支持
            try:
                range_match = range_header.replace("bytes=", "").split("-")
                start = int(range_match[0]) if range_match[0] else 0
                end = int(range_match[1]) if range_match[1] else len(content) - 1
                
                if start >= len(content) or end >= len(content) or start > end:
                    raise HTTPException(status_code=416, detail="请求的范围无效")
                
                content_range = content[start:end + 1]
                headers.update({
                    "Content-Range": f"bytes {start}-{end}/{len(content)}",
                    "Content-Length": str(len(content_range)),
                })
                
                return StreamingResponse(
                    iter([content_range]),
                    status_code=206,
                    headers=headers,
                    media_type=metadata.get("content_type", "application/octet-stream")
                )
            except (ValueError, IndexError):
                # 如果范围请求格式无效，忽略并返回完整文件
                pass
        
        # 返回完整文件
        return StreamingResponse(
            iter([content]),
            headers=headers,
            media_type=metadata.get("content_type", "application/octet-stream")
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error serving file {bucket_name}/{object_name}: {e}")
        raise HTTPException(status_code=500, detail="文件服务错误")


@router.delete("/{bucket_name}/{object_name:path}")
async def delete_file(
    bucket_name: str,
    object_name: str,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user_optional),
):
    """删除文件"""
    if not current_user:
        raise HTTPException(status_code=401, detail="需要身份验证")
    
    try:
        # 检查删除权限（使用完整权限系统）
        user_id = str(current_user.id)
        
        has_permission = await FilePermissionManager.can_user_access_file(
            db, user_id, bucket_name, object_name
        )
        
        if not has_permission:
            raise HTTPException(status_code=403, detail="没有删除此文件的权限")
        
        # 删除文件
        await FileService.delete_file(bucket_name, object_name)
        
        return {"message": "文件删除成功"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting file {bucket_name}/{object_name}: {e}")
        raise HTTPException(status_code=500, detail="删除文件失败")


@router.get("/{bucket_name}/{object_name:path}/info")
async def get_file_info(
    bucket_name: str,
    object_name: str,
    db: AsyncSessionDep,
    token: Optional[str] = Query(None, description="文件访问令牌"),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """获取文件信息（元数据）"""
    try:
        verified_access = False
        
        # 验证访问权限（同文件访问逻辑）
        if token:
            try:
                payload = FileTokenManager.verify_file_access_token(token)
                expected_path = f"{bucket_name}/{object_name}"
                if (payload.get("file_path") == expected_path and 
                    payload.get("bucket_name") == bucket_name and 
                    payload.get("object_name") == object_name):
                    verified_access = True
            except (jwt.ExpiredSignatureError, jwt.InvalidTokenError):
                pass
        
        elif current_user:
            user_id = str(current_user.id)
            
            # 使用完整权限检查
            has_permission = await FilePermissionManager.can_user_access_file(
                db, user_id, bucket_name, object_name
            )
            
            if has_permission:
                verified_access = True
        
        if not verified_access:
            raise HTTPException(status_code=401, detail="需要身份验证或有效的访问令牌")
        
        # 获取文件元数据
        metadata = await FileService.get_file_metadata(bucket_name, object_name)
        
        return {
            "bucket_name": bucket_name,
            "object_name": object_name,
            "size": metadata["size"],
            "content_type": metadata["content_type"],
            "last_modified": metadata["last_modified"],
            "etag": metadata["etag"]
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting file info {bucket_name}/{object_name}: {e}")
        raise HTTPException(status_code=500, detail="获取文件信息失败")


@router.get("/user/files")
async def get_user_files(
    db: AsyncSessionDep,
    bucket_name: Optional[str] = Query(None, description="存储桶名称"),
    limit: int = Query(100, ge=1, le=500, description="限制数量"),
    current_user: User = Depends(get_current_user_optional),
):
    """获取用户可访问的文件列表"""
    if not current_user:
        raise HTTPException(status_code=401, detail="需要身份验证")
    
    try:
        files = await FilePermissionManager.get_user_accessible_files(
            db, str(current_user.id), bucket_name, limit
        )
        
        return {
            "files": files,
            "count": len(files),
            "user_id": str(current_user.id)
        }
        
    except Exception as e:
        logger.error(f"Error getting user files: {e}")
        raise HTTPException(status_code=500, detail="获取文件列表失败")


@router.post("/user/files/{message_id}/revoke")
async def revoke_file_access(
    message_id: str,
    db: AsyncSessionDep,
    current_user: User = Depends(get_current_user_optional),
):
    """撤销文件访问权限（删除文件消息）"""
    if not current_user:
        raise HTTPException(status_code=401, detail="需要身份验证")
    
    try:
        success = await FilePermissionManager.revoke_file_access(
            db, str(current_user.id), message_id
        )
        
        if not success:
            raise HTTPException(status_code=404, detail="文件消息不存在或无权限撤销")
        
        return {"message": "文件访问权限已撤销"}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error revoking file access: {e}")
        raise HTTPException(status_code=500, detail="撤销文件访问失败")