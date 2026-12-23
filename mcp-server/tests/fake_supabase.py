"""An in-memory stand-in for Supabase Auth and PostgREST.

It checks every table, column and function argument against schema.json (taken
from the real database) and has NO row level security, so any tool that forgets
to filter by user shows another user's rows and fails the tests.
"""

from __future__ import annotations

import base64
import fnmatch
import json
import uuid
from pathlib import Path

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route

SCHEMA = json.loads((Path(__file__).parent / "schema.json").read_text())


def make_token(user_id: str) -> str:
    payload = base64.urlsafe_b64encode(json.dumps({"sub": user_id, "client_id": "test-client"}).encode())
    return f"h.{payload.decode().rstrip('=')}.s"


class FakeSupabase:
    def __init__(self):
        self.users: dict[str, str] = {}  # token -> user id
        self.tables: dict[str, list[dict]] = {name: [] for name in SCHEMA["tables"]}
        self.rpcs: list[tuple[str, dict]] = []
        self.app = Starlette(
            routes=[
                Route("/auth/v1/user", self.user),
                Route("/auth/v1/token", self.token, methods=["POST"]),
                Route("/rest/v1/rpc/{name}", self.rpc, methods=["POST"]),
                Route("/rest/v1/{table}", self.table, methods=["GET", "POST", "PATCH", "DELETE"]),
            ]
        )

    def add_user(self) -> tuple[str, str]:
        user_id = str(uuid.uuid4())
        token = make_token(user_id)
        self.users[token] = user_id
        return user_id, token

    def row(self, table: str, **values) -> dict:
        columns = SCHEMA["tables"][table]
        unknown = set(values) - set(columns)
        assert not unknown, f"unknown columns in {table}: {unknown}"
        row = {column: None for column in columns}
        if "id" in columns:
            row["id"] = str(uuid.uuid4())
        if "created_at" in columns:
            row["created_at"] = f"2026-01-01T00:00:{len(self.tables[table]):02d}"
        row.update(values)
        self.tables[table].append(row)
        return row

    def _who(self, request: Request) -> str | None:
        return self.users.get(request.headers.get("authorization", "").removeprefix("Bearer "))

    async def user(self, request: Request):
        user_id = self._who(request)
        return JSONResponse({"id": user_id}) if user_id else JSONResponse({"msg": "bad token"}, 401)

    async def token(self, request: Request):
        user_id, access = self.add_user()
        return JSONResponse(
            {"access_token": access, "refresh_token": "r", "expires_in": 3600, "user": {"id": user_id}}
        )

    async def rpc(self, request: Request):
        name = request.path_params["name"]
        args = await request.json()
        if set(args) != set(SCHEMA["functions"].get(name, [])):
            return JSONResponse({"message": f"wrong arguments for {name}: {sorted(args)}"}, 404)
        self.rpcs.append((name, args))
        return JSONResponse([] if name == "diary_search" else str(uuid.uuid4()))

    async def table(self, request: Request):
        if not self._who(request):
            return JSONResponse({"message": "no token"}, 401)
        table = request.path_params["table"]
        columns = SCHEMA["tables"].get(table)
        if columns is None:
            return JSONResponse({"message": f"no table {table}"}, 404)
        try:
            return await self._table(request, table, columns)
        except KeyError as error:
            return JSONResponse({"message": f"column {error} does not exist on {table}"}, 400)

    async def _table(self, request: Request, table: str, columns: list[str]):
        params = dict(request.query_params)
        select = params.pop("select", None)
        order = params.pop("order", None)
        limit = int(params.pop("limit", 1000))
        offset = int(params.pop("offset", 0))
        conflict = params.pop("on_conflict", None)
        rows = self.tables[table]
        matched = [r for r in rows if all(_match(r, key, value) for key, value in params.items())]
        wanted = select.split(",") if select else columns

        if request.method == "GET":
            for spec in reversed(order.split(",") if order else []):
                column, _, direction = spec.partition(".")
                matched.sort(key=lambda r: (r[column] is None, r[column]), reverse=direction == "desc")
            return JSONResponse([{c: r[c] for c in wanted} for r in matched[offset : offset + limit]])
        if request.method == "DELETE":
            assert params, "delete without filters"
            self.tables[table] = [r for r in rows if r not in matched]
            return JSONResponse(matched)
        body = await request.json()
        if request.method == "PATCH":
            assert params, "update without filters"
            assert set(body) <= set(columns), f"unknown columns {set(body) - set(columns)}"
            for row in matched:
                row.update(body)
            return JSONResponse(matched)
        items = body if isinstance(body, list) else [body]
        saved = []
        for item in items:
            unknown = set(item) - set(columns)
            if unknown:
                return JSONResponse({"message": f"unknown columns {unknown}"}, 400)
            keys = conflict.split(",") if conflict else []
            old = next((r for r in rows if keys and all(r[k] == item[k] for k in keys)), None)
            if old:
                old.update(item)
                saved.append(old)
            else:
                saved.append(self.row(table, **item))
        return JSONResponse(saved, 201) if saved else Response(status_code=201)


def _match(row: dict, key: str, value: str) -> bool:
    if key in ("and", "or"):
        parts = [p.split(".", 2) for p in _split(value[1:-1])]
        results = [_test(row[c], f"{op}.{v}") for c, op, v in parts]
        return all(results) if key == "and" else any(results)
    return _test(row[key], value)


def _split(text: str) -> list[str]:
    parts, current, quoted, escaped = [], "", False, False
    for char in text:
        if escaped:
            current, escaped = current + char, False
        elif char == "\\":
            escaped = True
        elif char == '"':
            quoted = not quoted
        elif char == "," and not quoted:
            parts.append(current)
            current = ""
        else:
            current += char
    return [*parts, current]


def _text(value) -> str:
    return str(value).lower() if isinstance(value, bool) else str(value)


def _test(cell, condition: str) -> bool:
    op, _, value = condition.partition(".")
    if op == "is":
        return cell is None
    if cell is None:
        return False
    text = _text(cell)
    if op == "eq":
        return text == value
    if op == "neq":
        return text != value
    if op == "in":
        return text in value[1:-1].split(",")
    if op == "ilike":
        return fnmatch.fnmatchcase(text.lower(), value.lower())
    if op == "gte":
        return text >= value
    if op == "lte":
        return text <= value
    raise AssertionError(f"filter {op} not supported")
