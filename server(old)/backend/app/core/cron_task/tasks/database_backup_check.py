from typing import Dict, Any
from datetime import datetime, timedelta
import os
import glob
from app.core.cron_task.base import AsyncTask
from app.core.cron_task.registry import registry
from app.my_logger import log
from app.core.cron_task.cron_task_config import cron_task_config
from app.core.config import settings


class DatabaseBackupCheck(AsyncTask):
    """数据库备份检查任务"""

    def __init__(self, task_id: str):
        super().__init__(task_id)
        # 直接使用字符串路径，避免Path对象可能的问题
        self.BACKUP_DIR = "/root/data/backup"

    def _get_backup_files(self, days: int = 1) -> list:
        """
        获取指定天数内的备份文件

        Args:
            days (int): 要检查的天数范围，默认为1（今天）

        Returns:
            list: 备份文件列表
        """
        # 详细记录检查信息
        log.info(f"检查备份目录: {self.BACKUP_DIR}")

        # 检查目录是否存在
        if not os.path.exists(self.BACKUP_DIR):
            log.warning(f"备份目录不存在: {self.BACKUP_DIR}")
            return []

        # 列出目录内容，调试用
        try:
            all_files = os.listdir(self.BACKUP_DIR)
            log.info(f"目录中的文件数量: {len(all_files)}")
            if len(all_files) > 0:
                log.info(f"目录中的部分文件: {all_files[:5]}")
        except Exception as e:
            log.error(f"列出目录内容时出错: {str(e)}")
            return []

        # 获取今天和昨天的日期格式
        today = datetime.now().strftime("%Y%m%d")
        yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y%m%d")
        log.info(f"今天的日期格式: {today}, 昨天的日期格式: {yesterday}")

        # 使用glob直接匹配文件模式
        backup_files = []
        try:
            # 查找今天的备份文件
            pattern = os.path.join(self.BACKUP_DIR, f"backup_{today}_*.sql")
            today_files = glob.glob(pattern)
            log.info(f"今天的备份文件匹配模式: {pattern}")
            log.info(f"找到今天的备份文件数量: {len(today_files)}")

            if today_files:
                backup_files.extend(today_files)
            elif days > 1:
                # 如果没有今天的文件，并且要检查多天，则检查昨天的文件
                pattern = os.path.join(self.BACKUP_DIR, f"backup_{yesterday}_*.sql")
                yesterday_files = glob.glob(pattern)
                log.info(f"昨天的备份文件匹配模式: {pattern}")
                log.info(f"找到昨天的备份文件数量: {len(yesterday_files)}")
                backup_files.extend(yesterday_files)

        except Exception as e:
            log.error(f"搜索备份文件时出错: {str(e)}")
            return []

        # 按修改时间排序，最新的在前
        backup_files.sort(key=lambda x: os.path.getmtime(x), reverse=True)
        return backup_files

    async def check_backup_status(self) -> None:
        """检查备份状态"""
        try:
            # 默认检查两天内的备份，允许昨天的备份也算有效
            backup_files = self._get_backup_files(days=2)

            if not backup_files:
                today = datetime.now().strftime("%Y-%m-%d")
                error_msg = (
                    f"警告：{today} 没有发现最近两天的数据库备份文件\n"
                    f"备份目录: {self.BACKUP_DIR}\n"
                    f"环境: {settings.ENVIRONMENT}"
                )
                log.error(error_msg)

                # TODO: 实现通知逻辑
                raise Exception(error_msg)

            # 检查最新备份文件的大小
            latest_backup = backup_files[0]
            file_size_bytes = os.path.getsize(latest_backup)
            file_size_mb = file_size_bytes / (1024 * 1024)  # 转换为 MB

            file_date = os.path.basename(latest_backup).split("_")[1]
            is_today = file_date == datetime.now().strftime("%Y%m%d")

            log.success(
                f"备份检查完成:\n"
                f"- 最新备份: {os.path.basename(latest_backup)}\n"
                f"- 是否为今天的备份: {'是' if is_today else '否 (昨天的备份)'}\n"
                f"- 文件大小: {file_size_mb:.2f}MB\n"
                f"- 备份时间: {datetime.fromtimestamp(os.path.getmtime(latest_backup)).strftime('%Y-%m-%d %H:%M:%S')}"
            )

            # 如果备份文件小于 1MB，可能有问题
            if file_size_mb < 1:
                warning_msg = f"警告：最新备份文件大小异常小 ({file_size_mb:.2f}MB)"
                log.warning(warning_msg)

                # TODO: 实现警告通知逻辑

        except Exception as e:
            log.error(f"检查数据库备份时出错: {str(e)}")
            raise

    async def __call__(self, task: Dict[str, Any]) -> None:
        """执行策略"""
        try:
            log.info(f"执行异步策略: {task['name']}")
            parameters = task.get("parameters", {})
            log.info(f"策略参数: {parameters}")

            await self.check_backup_status()
            log.success("策略执行成功")

        except Exception as e:
            log.error(f"策略执行失败: {str(e)}")
            raise


# 注册任务
config = cron_task_config.get_config("BACKUP_DB_CHECK")
if config and config.enabled:
    registry.register(DatabaseBackupCheck(config.id))
