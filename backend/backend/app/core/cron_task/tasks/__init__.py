"""Scheduler strategies package"""
from importlib import import_module
from pathlib import Path
from typing import List

def register_strategies() -> None:
    """自动注册所有策略模块"""
    # 获取当前目录下的所有 .py 文件
    strategy_files = Path(__file__).parent.glob("*.py")
    
    # 过滤出策略文件（排除 __init__.py 和其他非策略文件）
    strategy_modules: List[str] = [
        f.stem for f in strategy_files 
        if f.stem not in ["__init__", "__pycache__"]
    ]
    
    # 导入每个策略模块
    for module_name in strategy_modules:
        import_module(f".{module_name}", package=__package__)

# 在包导入时自动注册所有策略
register_strategies() 