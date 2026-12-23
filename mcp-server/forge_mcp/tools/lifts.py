"""Lifts, logged sets and the weekly lift plan."""

from __future__ import annotations

from datetime import date, timedelta
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError

from ..db import eq, in_
from ..util import ADD, CHANGE, READ, required_text, weekday

SET_COLUMNS = "id,lift_id,logged_on,attempt,reps,load_kg,created_at"


async def _lift_names(db, ids) -> dict[str, str]:
    ids = set(ids)
    if not ids:
        return {}
    rows = await db.select("lifts", "id,name", {"id": in_(sorted(ids))}, order="id")
    return {r["id"]: r["name"] for r in rows}


def _check_set(reps: int | None, load_kg: float | None, attempt: int | None) -> None:
    if reps is not None and reps < 1:
        raise ToolError("reps must be at least 1")
    if load_kg is not None and load_kg < 0:
        raise ToolError("load_kg cannot be negative")
    if attempt is not None and not 1 <= attempt <= 5:
        raise ToolError("attempt (set number) must be 1 to 5")


def _plan_target(db, weekday_number: int | None, day: date | None) -> tuple[str, dict]:
    if (weekday_number is None) == (day is None):
        raise ToolError("Give either weekday (every week) or day (that date only)")
    if day is not None:
        return "day_lifts", {"user_id": db.user_id, "logged_on": day.isoformat()}
    if not 0 <= weekday_number <= 6:
        raise ToolError("weekday is 0=Sunday .. 6=Saturday")
    return "weekday_lifts", {"user_id": db.user_id, "weekday": weekday_number}


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_lifts(search: str | None = None) -> list[dict]:
        """The lift catalogue (shared by all Forge users) with muscle names."""
        db = await ctx.forge()
        filters = {"name": f"ilike.*{search}*"} if search else {}
        lifts = await db.select("lifts", "id,name,muscle_id", filters, order="name,id")
        muscles = await db.select("muscles", "id,name", order="sort_order,name")
        names = {m["id"]: m["name"] for m in muscles}
        for lift in lifts:
            lift["muscle"] = names.get(lift["muscle_id"])
        return lifts

    @mcp.tool(annotations=READ)
    async def list_muscles() -> list[dict]:
        """Muscle groups."""
        db = await ctx.forge()
        return await db.select("muscles", "id,name", order="sort_order,name")

    @mcp.tool(annotations=ADD)
    async def create_lift(name: str, muscle_id: UUID | None = None) -> dict:
        """Add a lift to the catalogue. Every Forge user sees it, so check list_lifts first."""
        db = await ctx.forge()
        rows = await db.insert(
            "lifts",
            {"name": required_text(name, "Name"), "muscle_id": str(muscle_id) if muscle_id else None},
        )
        return rows[0]

    @mcp.tool(annotations=READ)
    async def get_sets(
        from_day: date | None = None,
        to_day: date | None = None,
        lift_id: UUID | None = None,
        limit: int = 200,
    ) -> list[dict]:
        """Logged sets, newest day first. Defaults: today only, or the last 90 days when lift_id is given."""
        db = await ctx.forge()
        end = to_day or ctx.today()
        start = from_day or (end - timedelta(days=90) if lift_id else end)
        filters = {"user_id": eq(db.user_id), "and": f"(logged_on.gte.{start},logged_on.lte.{end})"}
        if lift_id:
            filters["lift_id"] = eq(lift_id)
        sets = await db.select(
            "sets", SET_COLUMNS, filters, order="logged_on.desc,attempt,created_at", limit=max(1, limit)
        )
        names = await _lift_names(db, (s["lift_id"] for s in sets))
        for row in sets:
            row["lift"] = names.get(row["lift_id"])
        return sets

    @mcp.tool(annotations=ADD)
    async def log_set(
        lift_id: UUID, reps: int, load_kg: float, day: date | None = None, attempt: int | None = None
    ) -> dict:
        """Log one set. The set number (attempt, 1-5) is worked out when not given."""
        db = await ctx.forge()
        _check_set(reps, load_kg, attempt)
        day = day or ctx.today()
        await db.one("lifts", "id", {"id": eq(lift_id)}, "Lift")
        if attempt is None:
            done = await db.select(
                "sets",
                "attempt",
                {"user_id": eq(db.user_id), "lift_id": eq(lift_id), "logged_on": eq(day)},
                order="attempt.desc",
                limit=1,
            )
            attempt = min(done[0]["attempt"] + 1, 5) if done else 1
        rows = await db.insert(
            "sets",
            {
                "user_id": db.user_id,
                "lift_id": str(lift_id),
                "logged_on": day.isoformat(),
                "attempt": attempt,
                "reps": reps,
                "load_kg": load_kg,
            },
        )
        return rows[0]

    @mcp.tool(annotations=CHANGE)
    async def update_set(
        set_id: UUID, reps: int | None = None, load_kg: float | None = None, attempt: int | None = None
    ) -> dict:
        """Correct a logged set."""
        db = await ctx.forge()
        _check_set(reps, load_kg, attempt)
        changes = {
            k: v for k, v in {"reps": reps, "load_kg": load_kg, "attempt": attempt}.items() if v is not None
        }
        if not changes:
            raise ToolError("Nothing to change")
        return await db.update("sets", changes, {"id": eq(set_id), "user_id": eq(db.user_id)}, "Set")

    @mcp.tool(annotations=CHANGE)
    async def delete_set(set_id: UUID) -> str:
        """Permanently delete a logged set."""
        db = await ctx.forge()
        if not await db.delete("sets", {"id": eq(set_id), "user_id": eq(db.user_id)}):
            raise ToolError("Set not found")
        return "Set deleted"

    @mcp.tool(annotations=READ)
    async def get_lift_plan(day: date | None = None) -> dict:
        """Lifts planned for a day: the weekly plan for that weekday plus one-off additions."""
        db = await ctx.forge()
        day = day or ctx.today()
        weekly = await db.select(
            "weekday_lifts",
            "lift_id,position",
            {"user_id": eq(db.user_id), "weekday": eq(weekday(day))},
            order="position,created_at",
        )
        extra = await db.select(
            "day_lifts",
            "lift_id,position",
            {"user_id": eq(db.user_id), "logged_on": eq(day)},
            order="position,created_at",
        )
        names = await _lift_names(db, (r["lift_id"] for r in weekly + extra))
        return {
            "day": day.isoformat(),
            "weekday": weekday(day),
            "weekly": [{"lift_id": r["lift_id"], "lift": names.get(r["lift_id"])} for r in weekly],
            "this_day_only": [{"lift_id": r["lift_id"], "lift": names.get(r["lift_id"])} for r in extra],
        }

    @mcp.tool(annotations=ADD)
    async def add_planned_lift(lift_id: UUID, weekday: int | None = None, day: date | None = None) -> str:
        """Plan a lift every week on a weekday (0=Sunday), or on one date."""
        db = await ctx.forge()
        table, key = _plan_target(db, weekday, day)
        await db.one("lifts", "id", {"id": eq(lift_id)}, "Lift")
        existing = await db.select(
            table, "position", {k: eq(v) for k, v in key.items()}, order="position.desc", limit=1
        )
        position = existing[0]["position"] + 1 if existing else 0
        await db.insert(table, {**key, "lift_id": str(lift_id), "position": position})
        return "Lift planned"

    @mcp.tool(annotations=CHANGE)
    async def remove_planned_lift(lift_id: UUID, weekday: int | None = None, day: date | None = None) -> str:
        """Remove a lift from the weekly plan or from one date. Logged sets are kept."""
        db = await ctx.forge()
        table, key = _plan_target(db, weekday, day)
        filters = {k: eq(v) for k, v in key.items()} | {"lift_id": eq(lift_id)}
        if not await db.delete(table, filters):
            raise ToolError("That lift is not in the plan")
        return "Lift removed from the plan"
