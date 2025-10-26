import redis.asyncio as redis
import sentry_sdk
from fastapi import FastAPI
from fastapi.routing import APIRoute
from starlette.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.session import async_session_maker
from app.models import Role

from app.api.main import api_router
from app.core.config import settings
from app.my_logger import log
from app.core.redis.redis import init_redis, close_redis
from app.app_types import CustomFastAPI


def custom_generate_unique_id(route: APIRoute) -> str:
    return f"{route.tags[0]}-{route.name}"


if settings.SENTRY_DSN and settings.ENVIRONMENT != "local":
    sentry_sdk.init(dsn=str(settings.SENTRY_DSN), enable_tracing=True)


@asynccontextmanager
async def lifespan(app: CustomFastAPI):
    """Lifespan context manager for FastAPI app"""
    try:
        # 初始化Redis
        try:
            app.state.redis = await init_redis()
            log.success("Redis initialized successfully")
        except Exception as e:
            log.error(f"Failed to initialize Redis: {str(e)}")
            raise
        # 同步内置角色与权限
        try:
            from app.services.permission_sync import PermissionSyncService
            async with async_session_maker() as session:
                # 使用新的权限同步服务
                stats = await PermissionSyncService.sync_all_permissions(session, strict=True)
                
                log.success(f"Permission synchronization completed:")
                log.info(f"- Roles created: {stats['roles_created']}")
                log.info(f"- Roles updated: {stats['roles_updated']}")
                log.info(f"- Users updated: {stats['users_updated']}")
                log.info(f"- Total permissions synced: {stats['permissions_synced']}")
                
                # 可选：验证权限完整性
                validation_result = await PermissionSyncService.validate_permissions(session)
                if validation_result["invalid_permissions"] or validation_result["missing_roles"]:
                    log.warning("Permission validation found issues:")
                    if validation_result["invalid_permissions"]:
                        log.warning(f"Invalid permissions: {validation_result['invalid_permissions']}")
                    if validation_result["missing_roles"]:
                        log.warning(f"Missing roles: {validation_result['missing_roles']}")
                else:
                    log.success("All permissions validated successfully")
                    
            log.success("Default roles and user permissions synchronized successfully")
        except Exception as e:
            log.error(f"Failed to sync default roles and permissions: {str(e)}")
            # 不阻断应用启动，但建议关注日志
        
        yield

    finally:
        try:
            # 关闭 Redis
            await close_redis()
            log.success("Redis shutdown successfully")
        except Exception as e:
            log.error(f"Error during shutdown: {str(e)}")


app = CustomFastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    generate_unique_id_function=custom_generate_unique_id,
    lifespan=lifespan,
    description="Trading System API",
    version="1.0.0"
)

# Set all CORS enabled origins
if settings.all_cors_origins:
    log.info(f"CORS enabled origins: {settings.all_cors_origins}")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.all_cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix=settings.API_V1_STR)
