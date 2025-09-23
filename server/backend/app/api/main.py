from fastapi import APIRouter

from app.api.routes.auth import items, login, private
from app.api.routes.user import users, user_settings
from app.api.routes.role import roles
from app.api.routes.system import system
from app.api.routes.utils import utils
from app.api.routes.cron_task import cron_task
from app.api.routes.customer import customers
from app.api.routes.mold import molds
from app.api.routes.mold_development import mold_developments
from app.api.routes.mold_modification import mold_modifications
from app.api.routes.plastic import plastics
from app.api.routes.position import positions
from app.api.routes.position_type import position_types
from app.api.routes.product import products
from app.api.routes.project import projects
from app.api.routes.quotation import quotations
from app.api.routes.steel import steels
from app.api.routes.supplier import suppliers
from app.api.routes.assembly import assembly
from app.api.routes.job_task import job_tasks
from app.api.routes.job_task import ws as job_task_ws
from app.api.routes.system import ws as system_ws
from app.api.routes.task_template import task_templates
from app.api.routes import chat

from app.core.config import settings

api_router = APIRouter()

# Auth routes
api_router.include_router(login.router)
api_router.include_router(items.router)

# User routes
api_router.include_router(users.router)
api_router.include_router(user_settings.router)
api_router.include_router(roles.router)

# System routes
api_router.include_router(system.router)
api_router.include_router(utils.router)
api_router.include_router(cron_task.router)

# Business routes
api_router.include_router(customers.router)
api_router.include_router(molds.router)
api_router.include_router(mold_developments.router)
api_router.include_router(mold_modifications.router)
api_router.include_router(plastics.router)
api_router.include_router(position_types.router)
api_router.include_router(positions.router)
api_router.include_router(products.router)
api_router.include_router(projects.router)
api_router.include_router(quotations.router)
api_router.include_router(steels.router)
api_router.include_router(suppliers.router)
api_router.include_router(assembly.router)
api_router.include_router(job_tasks.router)
api_router.include_router(job_task_ws.router)
api_router.include_router(system_ws.router)
api_router.include_router(task_templates.router)

# Chat routes
api_router.include_router(chat.router, prefix="/chat", tags=["聊天系统"])

if settings.ENVIRONMENT == "local":
    api_router.include_router(private.router)
