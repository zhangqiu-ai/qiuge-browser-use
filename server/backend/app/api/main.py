from app.api.routes.mold import molds
from app.api.routes.user import users
from fastapi import APIRouter

from app.api.routes.system import system
from app.api.routes.auth import items, login, private
from app.api.routes.utils import utils
from app.api.routes.cron_task import cron_task
from app.api.routes.role import roles
from app.api.routes.customer import customers
from app.core.config import settings

api_router = APIRouter()
api_router.include_router(system.router)
api_router.include_router(login.router)
api_router.include_router(users.router)
api_router.include_router(roles.router)
api_router.include_router(utils.router)
api_router.include_router(items.router)
api_router.include_router(cron_task.router)
api_router.include_router(customers.router)
api_router.include_router(molds.router)

if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
