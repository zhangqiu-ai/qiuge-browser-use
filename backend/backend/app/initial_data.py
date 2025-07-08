import asyncio
from app.my_logger import log
from app.core.db import engine, init_db_async
from sqlmodel.ext.asyncio.session import AsyncSession

async def init() -> None:
    async with AsyncSession(engine) as session:
        # Use the new async function instead of running sync code in async context
        await init_db_async(session)
        await session.commit()


async def main() -> None:
    log.info("Creating initial data")
    await init()
    log.info("Initial data created")


if __name__ == "__main__":
    asyncio.run(main())