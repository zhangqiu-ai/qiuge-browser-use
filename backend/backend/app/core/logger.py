import sys
from loguru import logger as log
from app.core.config import settings

# Remove default handler
log.remove()

# Add console handler
log.add(
    sys.stderr,
    format=settings.LOG_FORMAT,
    level=settings.LOG_LEVEL,
    colorize=True
)

# Add file handler
log.add(
    settings.LOG_FILE_PATH,
    rotation=settings.LOG_ROTATION,
    retention=settings.LOG_RETENTION,
    compression=settings.LOG_COMPRESSION,
    level=settings.LOG_LEVEL,
    format=settings.LOG_FORMAT,
    enqueue=True
)

# Export configured logger directly 