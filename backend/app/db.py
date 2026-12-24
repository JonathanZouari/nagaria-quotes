import os
from typing import Any

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

_pool: ConnectionPool | None = None


def open_pool() -> None:
    global _pool
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not configured")
    _pool = ConnectionPool(url, min_size=1, max_size=5, open=False, check=ConnectionPool.check_connection,
                           kwargs={"autocommit": True, "row_factory": dict_row})
    _pool.open(wait=True, timeout=30)


def close_pool() -> None:
    if _pool:
        _pool.close()


def query(sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    if not _pool:
        raise RuntimeError("Database is not open")
    with _pool.connection() as c:
        cur = c.execute(sql, params)
        return cur.fetchall() if cur.description else []
