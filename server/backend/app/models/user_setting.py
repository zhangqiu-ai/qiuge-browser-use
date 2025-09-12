import uuid
from sqlmodel import Field, Relationship, SQLModel
from sqlalchemy import JSON, TIMESTAMP
from typing import Dict, Optional, TYPE_CHECKING
from datetime import datetime
from app.utils.utils import cn_now

if TYPE_CHECKING:
    from .user import User


class UserSettingBase(SQLModel):
    """用户设置基础模型"""
    setting_key: str = Field(max_length=100, description="设置键名")
    setting_value: Optional[Dict] = Field(default=None, sa_type=JSON, description="设置值（JSON格式）")
    description: Optional[str] = Field(default=None, max_length=255, description="设置描述")


class UserSettingCreate(UserSettingBase):
    """创建用户设置"""
    pass


class UserSettingUpdate(SQLModel):
    """更新用户设置"""
    setting_value: Optional[Dict] = Field(default=None, sa_type=JSON, description="设置值（JSON格式）")
    description: Optional[str] = Field(default=None, max_length=255, description="设置描述")


class UserSetting(UserSettingBase, table=True):
    """用户设置数据库模型"""
    __tablename__ = "user_setting"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="user.id", description="用户ID")
    created_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )
    updated_at: datetime = Field(
        default_factory=cn_now, sa_type=TIMESTAMP(timezone=True)
    )

    # 关系
    user: "User" = Relationship(back_populates="user_settings")


class UserSettingPublic(UserSettingBase):
    """用户设置公开模型"""
    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class UserSettingsPublic(SQLModel):
    """用户设置列表公开模型"""
    data: list[UserSettingPublic]
    count: int


# 预定义的设置键名常量
class UserSettingKeys:
    """用户设置键名常量"""
    JOB_TASK_TABLE_COLUMNS = "job_task_table_columns"  # 工作任务表格列配置
    JOB_TASK_TABLE_VIEW_MODE = "job_task_table_view_mode"  # 工作任务表格视图模式
    GENERAL_THEME = "general_theme"  # 主题设置
    GENERAL_LANGUAGE = "general_language"  # 语言设置


# 默认的表格列配置
DEFAULT_JOB_TASK_TABLE_COLUMNS = {
    "title": {"visible": True, "order": 1},
    "priority": {"visible": True, "order": 2},
    "task_content": {"visible": True, "order": 3},
    "images": {"visible": True, "order": 4},
    "status": {"visible": True, "order": 5},
    "actions": {"visible": True, "order": 6},
    "mold_id": {"visible": True, "order": 7},
    "product_id": {"visible": True, "order": 8},
    "assigned_to_id": {"visible": True, "order": 9},
    "accepted_at": {"visible": True, "order": 10},
    "required_completion_at": {"visible": True, "order": 11},
    "product_update_status": {"visible": True, "order": 12},
    "drawing_upload_status": {"visible": True, "order": 13},
}
