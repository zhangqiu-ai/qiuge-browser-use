from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import RedirectResponse

from .file_service import FileService

router = APIRouter(prefix="/files", tags=["files"])


@router.get("/{bucket_name}/{object_name:path}")
async def get_file(bucket_name: str, object_name: str):
    """获取文件"""
    try:
        # 获取文件的预签名URL并重定向
        file_url = await FileService.get_file_url(bucket_name, object_name)
        return RedirectResponse(url=file_url)
        
    except Exception as e:
        raise HTTPException(status_code=404, detail="文件不存在")


@router.delete("/{bucket_name}/{object_name:path}")
async def delete_file(bucket_name: str, object_name: str):
    """删除文件"""
    try:
        await FileService.delete_file(bucket_name, object_name)
        return {"message": "文件删除成功"}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
