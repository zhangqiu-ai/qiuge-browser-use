import asyncio
from sqlalchemy.ext.asyncio import AsyncEngine
from sqlmodel import select
from tenacity import after_log, before_log, retry, stop_after_attempt, wait_fixed

from app.my_logger import log
from app.core.db import engine

max_tries = 60 * 1  # 1 minutes
wait_seconds = 1


@retry(
    stop=stop_after_attempt(max_tries),
    wait=wait_fixed(wait_seconds),
    before=before_log(log, "INFO"),
    after=before_log(log, "WARNING"),
)
async def init(db_engine: AsyncEngine) -> None:
    try:
        async with db_engine.connect() as conn:
            await conn.execute(select(1))
            await conn.commit()
    except Exception as e:
        log.error(e)
        raise e


async def main() -> None:
    log.info("Initializing service")
    await init(engine)
    log.info("Service finished initializing")


if __name__ == "__main__":
    asyncio.run(main())
