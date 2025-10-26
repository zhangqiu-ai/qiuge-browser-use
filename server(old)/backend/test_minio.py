#!/usr/bin/env python3
"""测试MinIO连接的简单脚本"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from minio import Minio
from minio.error import S3Error
from app.core.config import settings

def test_minio_connection():
    """测试MinIO连接"""
    print(f"Testing MinIO connection to {settings.MINIO_HOST}:{settings.MINIO_PORT}")
    print(f"User: {settings.MINIO_ROOT_USER}")
    print(f"Secure: {settings.MINIO_SECURE}")
    
    try:
        # 创建MinIO客户端
        client = Minio(
            f"{settings.MINIO_HOST}:{settings.MINIO_PORT}",
            access_key=settings.MINIO_ROOT_USER,
            secret_key=settings.MINIO_ROOT_PASSWORD,
            secure=settings.MINIO_SECURE
        )
        
        # 测试连接
        buckets = client.list_buckets()
        print("✅ MinIO连接成功!")
        print(f"现有buckets: {[bucket.name for bucket in buckets]}")
        
        # 检查chat-files bucket
        bucket_name = "chat-files"
        if client.bucket_exists(bucket_name):
            print(f"✅ Bucket '{bucket_name}' 已存在")
        else:
            print(f"⚠️ Bucket '{bucket_name}' 不存在，正在创建...")
            client.make_bucket(bucket_name)
            print(f"✅ Bucket '{bucket_name}' 创建成功")
        
        # 测试上传一个小文件
        test_content = b"Test file for MinIO connection"
        from io import BytesIO
        client.put_object(
            bucket_name,
            "test/connection_test.txt",
            BytesIO(test_content),
            length=len(test_content),
            content_type="text/plain"
        )
        print("✅ 测试文件上传成功")
        
        # 生成预签名URL
        url = client.presigned_get_object(bucket_name, "test/connection_test.txt", expires=60*60)
        print(f"✅ 预签名URL生成成功: {url}")
        
        # 清理测试文件
        client.remove_object(bucket_name, "test/connection_test.txt")
        print("✅ 测试文件清理完成")
        
        return True
        
    except S3Error as e:
        print(f"❌ MinIO S3错误: {e}")
        return False
    except Exception as e:
        print(f"❌ 连接错误: {e}")
        return False

if __name__ == "__main__":
    test_minio_connection()
