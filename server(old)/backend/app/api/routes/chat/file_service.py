import os
import uuid
import logging
from typing import Dict, Any, Optional
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import UploadFile, HTTPException
from minio import Minio
from minio.error import S3Error

from app.core.config import settings
from app.utils.file_tokens import FileTokenManager

logger = logging.getLogger(__name__)


class FileService:
    """文件服务"""
    
    @staticmethod
    def _get_minio_client() -> Minio:
        """获取MinIO客户端"""
        try:
            client = Minio(
                settings.MINIO_ENDPOINT,
                access_key=settings.MINIO_ROOT_USER,
                secret_key=settings.MINIO_ROOT_PASSWORD,
                secure=settings.MINIO_SECURE
            )
            return client
        except Exception as e:
            logger.error(f"Failed to create MinIO client: {e}")
            raise HTTPException(status_code=500, detail="文件服务不可用")
    
    @staticmethod
    def _ensure_bucket_exists(client: Minio, bucket_name: str):
        """确保存储桶存在"""
        try:
            if not client.bucket_exists(bucket_name):
                client.make_bucket(bucket_name)
                logger.info(f"Created bucket: {bucket_name}")
        except S3Error as e:
            logger.error(f"Failed to create bucket {bucket_name}: {e}")
            raise HTTPException(status_code=500, detail="存储桶创建失败")
    
    @staticmethod
    def _get_file_extension(filename: str) -> str:
        """获取文件扩展名"""
        return Path(filename).suffix.lower()
    
    @staticmethod
    def _is_allowed_file_type(filename: str) -> bool:
        """检查文件类型是否允许"""
        # 从配置中获取允许的扩展名
        allowed_extensions_str = settings.FILE_ALLOWED_EXTENSIONS
        allowed_extensions = {f".{ext.strip()}" for ext in allowed_extensions_str.split(",")}
        
        extension = FileService._get_file_extension(filename)
        return extension in allowed_extensions
    
    @staticmethod
    def _get_content_type(filename: str) -> str:
        """根据文件扩展名获取Content-Type"""
        extension = FileService._get_file_extension(filename)
        
        content_types = {
            # 图片
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.bmp': 'image/bmp',
            '.webp': 'image/webp',
            '.svg': 'image/svg+xml',
            
            # 文档
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.xls': 'application/vnd.ms-excel',
            '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            '.ppt': 'application/vnd.ms-powerpoint',
            '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            '.txt': 'text/plain',
            
            # 音频
            '.mp3': 'audio/mpeg',
            '.wav': 'audio/wav',
            '.m4a': 'audio/mp4',
            '.aac': 'audio/aac',
            '.flac': 'audio/flac',
            
            # 视频
            '.mp4': 'video/mp4',
            '.avi': 'video/x-msvideo',
            '.mov': 'video/quicktime',
            '.wmv': 'video/x-ms-wmv',
            '.flv': 'video/x-flv',
            '.webm': 'video/webm',
            
            # 压缩文件
            '.zip': 'application/zip',
            '.rar': 'application/x-rar-compressed',
            '.7z': 'application/x-7z-compressed',
            '.tar': 'application/x-tar',
            '.gz': 'application/gzip'
        }
        
        return content_types.get(extension, 'application/octet-stream')
    
    @staticmethod
    async def upload_chat_file(file: UploadFile, user_id: str) -> Dict[str, Any]:
        """上传聊天文件到MinIO"""
        # 检查文件大小 (从配置获取最大大小)
        max_size = settings.FILE_MAX_SIZE_MB * 1024 * 1024
        
        # 读取文件内容
        content = await file.read()
        file_size = len(content)
        
        if file_size > max_size:
            raise HTTPException(status_code=400, detail=f"文件大小不能超过{settings.FILE_MAX_SIZE_MB}MB")
        
        if file_size == 0:
            raise HTTPException(status_code=400, detail="文件不能为空")
        
        # 检查文件类型
        if not FileService._is_allowed_file_type(file.filename):
            raise HTTPException(status_code=400, detail="不支持的文件类型")
        
        try:
            client = FileService._get_minio_client()
            bucket_name = settings.FILE_BUCKET_NAME
            
            # 确保存储桶存在
            FileService._ensure_bucket_exists(client, bucket_name)
            
            # 生成唯一文件名
            file_extension = FileService._get_file_extension(file.filename)
            unique_filename = f"{user_id}/{datetime.now().strftime('%Y/%m/%d')}/{uuid.uuid4().hex}{file_extension}"
            
            # 获取Content-Type
            content_type = FileService._get_content_type(file.filename)
            
            # 上传文件
            from io import BytesIO
            client.put_object(
                bucket_name,
                unique_filename,
                BytesIO(content),
                length=file_size,
                content_type=content_type
            )
            
            # 只存储文件路径，不包含令牌（令牌动态生成）
            file_url = f"/api/v1/chat/files/{bucket_name}/{unique_filename}"
            logger.info(f"Generated file access URL: {file_url}")
            
            logger.info(f"File uploaded successfully: {unique_filename}")
            
            return {
                "file_url": file_url,
                "file_name": file.filename,
                "file_size": file_size,
                "file_type": content_type,
                "bucket": bucket_name,
                "object_name": unique_filename
            }
            
        except S3Error as e:
            logger.error(f"MinIO error uploading file: {e}")
            raise HTTPException(status_code=500, detail="文件上传失败")
        except Exception as e:
            logger.error(f"Error uploading file: {e}")
            raise HTTPException(status_code=500, detail="文件上传失败")
    
    @staticmethod
    async def get_file_url(bucket_name: str, object_name: str, user_id: Optional[str] = None) -> str:
        """获取文件访问URL"""
        try:
            # 如果提供了用户ID，生成带身份验证的URL
            if user_id:
                try:
                    access_token = FileTokenManager.create_file_access_token(
                        file_path=f"{bucket_name}/{object_name}",
                        user_id=user_id,
                        bucket_name=bucket_name,
                        object_name=object_name
                    )
                    return f"/api/v1/chat/files/{bucket_name}/{object_name}?token={access_token}"
                except Exception as e:
                    logger.warning(f"Failed to create access token, using presigned URL: {e}")
            
            # 降级到预签名URL
            client = FileService._get_minio_client()
            from datetime import timedelta
            expires = timedelta(hours=settings.FILE_PRESIGNED_URL_EXPIRE_HOURS)
            url = client.presigned_get_object(bucket_name, object_name, expires=expires)
            
            return url
            
        except S3Error as e:
            logger.error(f"MinIO error getting file URL: {e}")
            raise HTTPException(status_code=500, detail="获取文件URL失败")
        except Exception as e:
            logger.error(f"Error getting file URL: {e}")
            raise HTTPException(status_code=500, detail="获取文件URL失败")
    
    @staticmethod
    async def get_file_url_safe(bucket_name: str, object_name: str, user_id: Optional[str] = None) -> str | None:
        """安全获取文件访问URL，失败时返回None而不抛出异常"""
        try:
            # 直接生成MinIO预签名URL，不使用代理
            client = FileService._get_minio_client()
            
            # MinIO期望timedelta对象，不是秒数
            from datetime import timedelta
            expires = timedelta(hours=settings.FILE_PRESIGNED_URL_EXPIRE_HOURS)
            
            url = client.presigned_get_object(bucket_name, object_name, expires=expires)
            
            logger.info(f"Generated MinIO presigned URL: {url[:100]}...")
            return url
            
        except Exception as e:
            logger.error(f"Error getting MinIO presigned URL for {bucket_name}/{object_name}: {e}")
            return None
    
    @staticmethod
    async def get_file_content(bucket_name: str, object_name: str) -> bytes:
        """获取文件内容"""
        try:
            client = FileService._get_minio_client()
            
            # 检查文件是否存在
            try:
                client.stat_object(bucket_name, object_name)
            except S3Error as e:
                if e.code == "NoSuchKey":
                    raise HTTPException(status_code=404, detail="文件不存在")
                raise
            
            # 获取文件内容
            response = client.get_object(bucket_name, object_name)
            content = response.read()
            response.close()
            response.release_conn()
            
            logger.info(f"Retrieved file content: {object_name}")
            return content
            
        except HTTPException:
            raise
        except S3Error as e:
            logger.error(f"MinIO error getting file content: {e}")
            raise HTTPException(status_code=500, detail="获取文件内容失败")
        except Exception as e:
            logger.error(f"Error getting file content: {e}")
            raise HTTPException(status_code=500, detail="获取文件内容失败")
    
    @staticmethod
    async def get_file_metadata(bucket_name: str, object_name: str) -> Dict[str, Any]:
        """获取文件元数据"""
        try:
            client = FileService._get_minio_client()
            
            stat = client.stat_object(bucket_name, object_name)
            
            return {
                "size": stat.size,
                "content_type": stat.content_type,
                "last_modified": stat.last_modified,
                "etag": stat.etag
            }
            
        except S3Error as e:
            if e.code == "NoSuchKey":
                raise HTTPException(status_code=404, detail="文件不存在")
            logger.error(f"MinIO error getting file metadata: {e}")
            raise HTTPException(status_code=500, detail="获取文件元数据失败")
        except Exception as e:
            logger.error(f"Error getting file metadata: {e}")
            raise HTTPException(status_code=500, detail="获取文件元数据失败")

    @staticmethod
    async def delete_file(bucket_name: str, object_name: str):
        """删除文件"""
        try:
            client = FileService._get_minio_client()
            client.remove_object(bucket_name, object_name)
            
            logger.info(f"File deleted successfully: {object_name}")
            
        except S3Error as e:
            logger.error(f"MinIO error deleting file: {e}")
            raise HTTPException(status_code=500, detail="文件删除失败")
        except Exception as e:
            logger.error(f"Error deleting file: {e}")
            raise HTTPException(status_code=500, detail="文件删除失败")
