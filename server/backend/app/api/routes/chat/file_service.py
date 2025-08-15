import os
import uuid
import logging
from typing import Dict, Any
from datetime import datetime
from pathlib import Path

from fastapi import UploadFile, HTTPException
from minio import Minio
from minio.error import S3Error

from app.core.config import settings

logger = logging.getLogger(__name__)


class FileService:
    """文件服务"""
    
    @staticmethod
    def _get_minio_client() -> Minio:
        """获取MinIO客户端"""
        try:
            client = Minio(
                f"{settings.MINIO_HOST}:{settings.MINIO_PORT}",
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
        allowed_extensions = {
            # 图片
            '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg',
            # 文档
            '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt',
            # 音频
            '.mp3', '.wav', '.m4a', '.aac', '.flac',
            # 视频
            '.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm',
            # 压缩文件
            '.zip', '.rar', '.7z', '.tar', '.gz'
        }
        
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
        # 检查文件大小 (最大100MB)
        max_size = 100 * 1024 * 1024  # 100MB
        
        # 读取文件内容
        content = await file.read()
        file_size = len(content)
        
        if file_size > max_size:
            raise HTTPException(status_code=400, detail="文件大小不能超过100MB")
        
        if file_size == 0:
            raise HTTPException(status_code=400, detail="文件不能为空")
        
        # 检查文件类型
        if not FileService._is_allowed_file_type(file.filename):
            raise HTTPException(status_code=400, detail="不支持的文件类型")
        
        try:
            client = FileService._get_minio_client()
            bucket_name = "chat-files"
            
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
            
            # 生成文件URL
            file_url = f"/api/v1/chat/files/{bucket_name}/{unique_filename}"
            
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
    async def get_file_url(bucket_name: str, object_name: str) -> str:
        """获取文件访问URL"""
        try:
            client = FileService._get_minio_client()
            
            # 生成预签名URL (7天有效期)
            url = client.presigned_get_object(bucket_name, object_name, expires=7*24*60*60)
            
            return url
            
        except S3Error as e:
            logger.error(f"MinIO error getting file URL: {e}")
            raise HTTPException(status_code=500, detail="获取文件URL失败")
        except Exception as e:
            logger.error(f"Error getting file URL: {e}")
            raise HTTPException(status_code=500, detail="获取文件URL失败")
    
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
