"""Strategy configurations"""

from typing import Dict, NamedTuple, List
from pathlib import Path
import yaml
from app.my_logger import log


class CronTaskConfig(NamedTuple):
    """Cron task configuration containing both ID and description"""

    id: str
    name: str
    description: str
    enabled: bool


class CronTaskConfigLoader:
    """Cron task configuration loader"""

    _instance = None
    _configs: Dict[str, CronTaskConfig] = {}

    def __init__(self):
        self._load_configs()

    @classmethod
    def instance(cls) -> "CronTaskConfigLoader":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _load_configs(self) -> None:
        """Load configurations from YAML file"""
        try:
            config_path = Path(__file__).parent / "config" / "strategies.yaml"
            with open(config_path, "r", encoding="utf-8") as f:
                data = yaml.safe_load(f)

            for strategy_id, config in data["strategies"].items():
                self._configs[strategy_id] = CronTaskConfig(
                    id=config["id"],
                    name=config["name"],
                    description=config["description"],
                    enabled=config["enabled"],
                )

            log.info(f"Loaded {len(self._configs)} strategy configurations")
        except Exception as e:
            log.error(f"Failed to load strategy configurations: {str(e)}")
            raise

    def get_config(self, strategy_id: str) -> CronTaskConfig:
        """Get strategy configuration by ID"""
        return self._configs.get(strategy_id)

    def get_all_configs(self) -> Dict[str, CronTaskConfig]:
        """Get all strategy configurations"""
        return self._configs.copy()

    def get_enabled_configs(self) -> Dict[str, CronTaskConfig]:
        """Get all enabled strategy configurations"""
        return {
            strategy_id: config
            for strategy_id, config in self._configs.items()
            if config.enabled
        }


# Create singleton instance
cron_task_config = CronTaskConfigLoader.instance()
