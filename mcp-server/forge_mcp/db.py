"""A small PostgREST client that always acts as the signed-in user.

Row level security in Forge lets group friends read some of each other's rows,
so callers must also filter by `user_id` (or check ownership of the parent row).
"""

from __future__ import annotations

from typing import Any

import httpx2
from mcp.server.mcpserver.exceptions import ToolError

PAGE = 1000


class Forge:
    def __init__(self, http: httpx2.AsyncClient, url: str, key: str, token: str, user_id: str):
        self.user_id = user_id
        self._http = http
        self._url = f"{url}/rest/v1"
        self._headers = {"apikey": key, "Authorization": f"Bearer {token}"}

    async def _send(
        self,
        method: str,
        path: str,
        params: list[tuple[str, str]] | None = None,
        json: Any = None,
        prefer: str | None = None,
    ) -> Any:
        headers = dict(self._headers)
        if prefer:
            headers["Prefer"] = prefer
        response = await self._http.request(
            method, f"{self._url}/{path}", params=params, json=json, headers=headers
        )
        if response.status_code >= 400:
            try:
                message = response.json().get("message") or response.text
            except ValueError:
                message = response.text
            raise ToolError(f"Forge refused the request: {message}")
        if not response.content:
            return None
        return response.json()

    async def select(
        self,
        table: str,
        columns: str,
        filters: dict[str, str] | None = None,
        order: str | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        base = [("select", columns), *(filters or {}).items()]
        if order:
            base.append(("order", order))
        rows: list[dict[str, Any]] = []
        while True:
            size = PAGE if limit is None else min(PAGE, limit - len(rows))
            page = await self._send("GET", table, [*base, ("limit", str(size)), ("offset", str(len(rows)))])
            rows.extend(page)
            if len(page) < size or (limit is not None and len(rows) >= limit):
                return rows

    async def one(self, table: str, columns: str, filters: dict[str, str], what: str) -> dict[str, Any]:
        rows = await self.select(table, columns, filters, limit=1)
        if not rows:
            raise ToolError(f"{what} not found")
        return rows[0]

    async def insert(self, table: str, rows: dict | list) -> list[dict[str, Any]]:
        return await self._send("POST", table, json=rows, prefer="return=representation")

    async def upsert(self, table: str, row: dict | list, on_conflict: str) -> list[dict[str, Any]]:
        return await self._send(
            "POST",
            table,
            [("on_conflict", on_conflict)],
            json=row,
            prefer="resolution=merge-duplicates,return=representation",
        )

    async def patch(self, table: str, values: dict, filters: dict[str, str]) -> list[dict[str, Any]]:
        _require_filters(filters)
        return await self._send("PATCH", table, list(filters.items()), values, "return=representation")

    async def update(self, table: str, values: dict, filters: dict[str, str], what: str) -> dict[str, Any]:
        """Change one row, failing when nothing matched."""
        rows = await self.patch(table, values, filters)
        if not rows:
            raise ToolError(f"{what} not found")
        return rows[0]

    async def delete(self, table: str, filters: dict[str, str]) -> list[dict[str, Any]]:
        _require_filters(filters)
        return await self._send("DELETE", table, list(filters.items()), prefer="return=representation")

    async def rpc(self, name: str, args: dict) -> Any:
        return await self._send("POST", f"rpc/{name}", json=args)


def _require_filters(filters: dict[str, str]) -> None:
    if not filters:
        raise RuntimeError("Refusing to change every row")


def eq(value: Any) -> str:
    if isinstance(value, bool):
        value = "true" if value else "false"
    return f"eq.{value}"


def in_(values: Any) -> str:
    """Only for ids and dates, which never contain commas or brackets."""
    return f"in.({','.join(str(v) for v in values)})"
