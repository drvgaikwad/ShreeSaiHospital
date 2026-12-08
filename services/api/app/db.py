import os
from collections.abc import Generator

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine, Connection

_engine: Engine | None = None

def get_engine() -> Engine:
    global _engine
    if _engine is None:
        url = os.getenv("DATABASE_URL")
        if not url:
            raise HTTPException(
                status_code=503,
                detail="Database is not configured. Set DATABASE_URL and apply database migrations.",
            )
        _engine = create_engine(url, pool_pre_ping=True, future=True)
    return _engine

def get_connection() -> Generator[Connection, None, None]:
    try:
        with get_engine().connect() as connection:
            yield connection
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Property database is unavailable.") from exc
