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
            async with async_session_maker() as session:
                await Role.create_default_roles(session)
                # 建议严格同步，确保枚举更新后立即反映到DB
                await Role.sync_default_roles(session, strict=True)
                
                # 同步用户权限：将角色权限同步到有角色的用户
                from sqlmodel import select
                from app.models import User
                statement = select(User).where(User.role_id.is_not(None))
                result = await session.exec(statement)
                users = result.all()
                
                updated_count = 0
                for user in users:
                    if user.role_id:
                        role = await session.get(Role, user.role_id)
                        if role and role.permissions:
                            # 合并用户权限和角色权限
                            user_permissions = set(user.permissions or [])
                            role_permissions = set(role.permissions or [])
                            all_permissions = list(user_permissions.union(role_permissions))
                            
                            if set(user.permissions or []) != set(all_permissions):
                                user.permissions = all_permissions
                                session.add(user)
                                updated_count += 1
                
                if updated_count > 0:
                    await session.commit()
                    log.info(f"Synchronized permissions for {updated_count} users")
                    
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
