"""Habits and their daily counts. Mirrors the Echo app's rules (lib/gym.ts)."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Literal
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError

from ..db import eq, in_
from ..util import ADD, CHANGE, READ, clock, required_text, week_of, weekday

Recurrence = Literal["per_day", "per_week"]
ALL_WEEK = [0, 1, 2, 3, 4, 5, 6]
HABIT_COLUMNS = (
    "id,name,recurrence,frequency,weekdays,sort_order,active,section_id,food_id,food_amount,"
    "remind_enabled,remind_first_time,remind_every_minutes"
)


async def _habit(db, habit_id: UUID) -> dict:
    return await db.one("habits", HABIT_COLUMNS, {"id": eq(habit_id), "user_id": eq(db.user_id)}, "Habit")


async def _week_counts(db, day: date, habit_id=None) -> list[dict]:
    filters = {"user_id": eq(db.user_id), "logged_on": in_(d.isoformat() for d in week_of(day))}
    if habit_id:
        filters["habit_id"] = eq(habit_id)
    return await db.select(
        "habit_day_counts", "habit_id,logged_on,count,completed_at", filters, order="habit_id,logged_on"
    )


def _done(habit: dict, counts: list[dict], day: date) -> int:
    mine = [c for c in counts if c["habit_id"] == habit["id"]]
    if habit["recurrence"] == "per_day":
        mine = [c for c in mine if c["logged_on"] == day.isoformat()]
    return sum(c["count"] for c in mine)


def _day_count(counts: list[dict], habit_id: str, day: date) -> int:
    return next(
        (c["count"] for c in counts if c["habit_id"] == habit_id and c["logged_on"] == day.isoformat()), 0
    )


async def _set_count(db, habit: dict, day: date, count: int) -> int:
    count = max(0, count)
    counts = await _week_counts(db, day, habit["id"])
    row_filter = {"habit_id": eq(habit["id"]), "logged_on": eq(day.isoformat()), "user_id": eq(db.user_id)}
    others = [c for c in counts if c["logged_on"] != day.isoformat()]
    after = others + [{"habit_id": habit["id"], "logged_on": day.isoformat(), "count": count}]
    complete = _done(habit, after, day) >= habit["frequency"]
    clear_week = {
        "habit_id": eq(habit["id"]),
        "user_id": eq(db.user_id),
        "logged_on": in_(d.isoformat() for d in week_of(day)),
    }
    if count == 0:
        await db.delete("habit_day_counts", row_filter)
    if not complete and habit["recurrence"] == "per_week":
        # A week that is no longer complete loses its completion stamps.
        await db.patch("habit_day_counts", {"completed_at": None}, clear_week)
    if count == 0:
        return 0
    existing = next((c for c in counts if c["logged_on"] == day.isoformat()), None)
    now = datetime.now(UTC).isoformat()
    completed_at = ((existing or {}).get("completed_at") or now) if complete else None
    await db.upsert(
        "habit_day_counts",
        {
            "habit_id": habit["id"],
            "user_id": db.user_id,
            "logged_on": day.isoformat(),
            "count": count,
            "updated_at": now,
            "completed_at": completed_at,
        },
        "habit_id,logged_on",
    )
    return count


async def _linked_intakes(db, habit_id: str, day: date) -> list[dict]:
    return await db.select(
        "intakes",
        "id,source_habit_frequency_index",
        {"source_habit_id": eq(habit_id), "logged_on": eq(day.isoformat()), "user_id": eq(db.user_id)},
        order="source_habit_frequency_index.desc",
    )


async def _check_section_and_food(db, section_id: UUID | None, food_id: UUID | None) -> None:
    if section_id:
        await db.one(
            "habit_sections", "id", {"id": eq(section_id), "user_id": eq(db.user_id)}, "Habit section"
        )
    if food_id:
        await db.one("foods", "id", {"id": eq(food_id), "user_id": eq(db.user_id)}, "Food")


def _reminder(enabled: bool | None, first_time: str | None, every: int | None, current: dict) -> dict:
    """The reminder columns to write, by the Echo app's rules. Empty when nothing was asked."""
    if enabled is None and first_time is None and every is None:
        return {}
    if enabled is False:
        if first_time is not None or every is not None:
            raise ToolError("Leave the reminder time and repeat empty when turning it off")
        return {"remind_enabled": False, "remind_first_time": None, "remind_every_minutes": None}
    if not current.get("remind_enabled"):
        current = {}
    time = clock(first_time) if first_time is not None else current.get("remind_first_time")
    if not time:
        raise ToolError("Give remind_first_time (HH:MM) to turn the reminder on")
    if every is None:
        every = current.get("remind_every_minutes")
    elif every == 0:
        every = None
    elif every < 5:
        raise ToolError("remind_every_minutes must be 5 or more, or 0 for no repeat")
    return {"remind_enabled": True, "remind_first_time": time, "remind_every_minutes": every}


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_habits(day: date | None = None, include_archived: bool = False) -> list[dict]:
        """Habits with progress on a day (default today). For per_week habits `done` is the Mon-Sun total."""
        db = await ctx.forge()
        day = day or ctx.today()
        filters = {"user_id": eq(db.user_id)}
        if not include_archived:
            filters["active"] = eq(True)
        habits = await db.select("habits", HABIT_COLUMNS, filters, order="sort_order,created_at")
        sections = await db.select(
            "habit_sections", "id,name", {"user_id": eq(db.user_id)}, order="sort_order"
        )
        names = {s["id"]: s["name"] for s in sections}
        counts = await _week_counts(db, day)
        for habit in habits:
            done = _done(habit, counts, day)
            habit["section"] = names.get(habit["section_id"])
            habit["done"] = done
            habit["complete"] = done >= habit["frequency"]
            habit["due_on_day"] = habit["recurrence"] == "per_week" or weekday(day) in habit["weekdays"]
        return habits

    @mcp.tool(annotations=ADD)
    async def bump_habit(habit_id: UUID, delta: int = 1, day: date | None = None) -> dict:
        """Tick a habit (delta 1) or untick it (delta -1).

        A food-linked habit also logs or removes that food.
        """
        db = await ctx.forge()
        day = day or ctx.today()
        if not -50 <= delta <= 50:
            raise ToolError("delta must be between -50 and 50")
        habit = await _habit(db, habit_id)
        current = _day_count(await _week_counts(db, day, habit["id"]), habit["id"], day)
        linked = bool(habit["food_id"] and habit["food_amount"] is not None)
        if delta == 0:
            return {"count": current}
        if linked:
            intakes = await _linked_intakes(db, habit["id"], day)
            if len(intakes) != current:
                current = await _set_count(db, habit, day, len(intakes))
        if delta > 0 and linked:
            for _ in range(delta):
                await db.rpc(
                    "bump_habit_linked_intake",
                    {"p_habit_id": habit["id"], "p_logged_on": day.isoformat()},
                )
        elif delta < 0 and linked and intakes:
            for intake in intakes[:-delta]:
                # A database trigger lowers the habit count.
                await db.delete("intakes", {"id": eq(intake["id"]), "user_id": eq(db.user_id)})
        else:
            await _set_count(db, habit, day, current + delta)
        counts = await _week_counts(db, day, habit["id"])
        return {
            "count": _day_count(counts, habit["id"], day),
            "done": _done(habit, counts, day),
            "target": habit["frequency"],
            "food_linked": linked,
        }

    @mcp.tool(annotations=ADD)
    async def create_habit(
        name: str,
        frequency: int = 1,
        recurrence: Recurrence = "per_day",
        weekdays: list[int] | None = None,
        section_id: UUID | None = None,
        food_id: UUID | None = None,
        food_amount: float | None = None,
        remind_first_time: str | None = None,
        remind_every_minutes: int | None = None,
    ) -> dict:
        """Add a habit. weekdays: 0=Sunday..6=Saturday, for per_day habits.

        For a phone reminder give remind_first_time (HH:MM, 24 hour), and remind_every_minutes (5 or
        more) to repeat until done. The phone schedules it when Echo's Habits tab is next opened.
        As in the app, group friends can see the habit.
        """
        db = await ctx.forge()
        if (food_id is None) != (food_amount is None):
            raise ToolError("Give food_id and food_amount together")
        await _check_section_and_food(db, section_id, food_id)
        reminder = _reminder(None, remind_first_time, remind_every_minutes, {})
        existing = await db.select(
            "habits", "sort_order", {"user_id": eq(db.user_id)}, order="sort_order.desc", limit=1
        )
        rows = await db.insert(
            "habits",
            {
                "user_id": db.user_id,
                "name": required_text(name, "Name"),
                "recurrence": recurrence,
                "frequency": frequency,
                "weekdays": ALL_WEEK if recurrence == "per_week" or weekdays is None else weekdays,
                "sort_order": existing[0]["sort_order"] + 1 if existing else 0,
                "active": True,
                "section_id": str(section_id) if section_id else None,
                "food_id": str(food_id) if food_id else None,
                "food_amount": food_amount,
                **reminder,
            },
        )
        return rows[0]

    @mcp.tool(annotations=CHANGE)
    async def update_habit(
        habit_id: UUID,
        name: str | None = None,
        frequency: int | None = None,
        recurrence: Recurrence | None = None,
        weekdays: list[int] | None = None,
        section_id: UUID | None = None,
        active: bool | None = None,
        remind_enabled: bool | None = None,
        remind_first_time: str | None = None,
        remind_every_minutes: int | None = None,
    ) -> dict:
        """Change a habit. active=false archives it (history is kept).

        Reminder: remind_first_time (HH:MM, 24 hour) turns it on or moves it. remind_every_minutes
        (5 or more) repeats until done, 0 means once. remind_enabled=false turns it off. The phone
        picks the change up when Echo's Habits tab is next opened.
        """
        db = await ctx.forge()
        current = await _habit(db, habit_id)
        reminder = _reminder(remind_enabled, remind_first_time, remind_every_minutes, current)
        await _check_section_and_food(db, section_id, None)
        changes = {
            key: value
            for key, value in {
                "name": required_text(name, "Name") if name is not None else None,
                "frequency": frequency,
                "recurrence": recurrence,
                "weekdays": ALL_WEEK if recurrence == "per_week" else weekdays,
                "section_id": str(section_id) if section_id else None,
                "active": active,
            }.items()
            if value is not None
        }
        # Merged after the filter above: turning a reminder off writes nulls.
        changes.update(reminder)
        if not changes:
            raise ToolError("Nothing to change")
        return await db.update("habits", changes, {"id": eq(habit_id), "user_id": eq(db.user_id)}, "Habit")

    @mcp.tool(annotations=READ)
    async def list_habit_sections() -> list[dict]:
        """Headings that habits are grouped under."""
        db = await ctx.forge()
        return await db.select(
            "habit_sections", "id,name,sort_order", {"user_id": eq(db.user_id)}, order="sort_order"
        )

    @mcp.tool(annotations=ADD)
    async def create_habit_section(name: str) -> dict:
        """Add a habit section."""
        db = await ctx.forge()
        last = await db.select(
            "habit_sections", "sort_order", {"user_id": eq(db.user_id)}, order="sort_order.desc", limit=1
        )
        rows = await db.insert(
            "habit_sections",
            {
                "user_id": db.user_id,
                "name": required_text(name, "Name"),
                "sort_order": last[0]["sort_order"] + 1 if last else 0,
            },
        )
        return rows[0]
