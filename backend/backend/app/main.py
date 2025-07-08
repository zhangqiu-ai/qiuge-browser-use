import sentry_sdk
from fastapi import FastAPI
from fastapi.routing import APIRoute
from starlette.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.api.main import api_router
from app.core.config import settings
from app.my_logger import log
from app.core.cron_task import scheduler


def custom_generate_unique_id(route: APIRoute) -> str:
    return f"{route.tags[0]}-{route.name}"


if settings.SENTRY_DSN and settings.ENVIRONMENT != "local":
    sentry_sdk.init(dsn=str(settings.SENTRY_DSN), enable_tracing=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager for FastAPI app"""
    try:
        # Start scheduler
        await scheduler.start()
        log.success("APScheduler started successfully")

        # 判断环境
        if settings.ENVIRONMENT == "local":
            msg = "Electron 桌面应用在 <本地开发环境> 启动成功"
        else:
            msg = "Electron 桌面应用在 <生产环境> 启动成功"

        log.info(msg)

        yield

    finally:
        # Ensure scheduler is properly shutdown
        if scheduler and scheduler.scheduler.running:
            scheduler.shutdown(wait=False)
            log.success("APScheduler shutdown successfully")


app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    generate_unique_id_function=custom_generate_unique_id,
    lifespan=lifespan,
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
