"""Threads (nested to-dos with a log), roles, deadlines and the calendar."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any, Literal
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError

from ..db import eq
from ..util import ADD, CHANGE, READ, clock, required_text

Status = Literal["doing", "waiting", "blocked", "done"]
Repeat = Literal["never", "daily", "weekly", "monthly", "yearly"]

THREAD_COLUMNS = (
    "id,parent_id,name,status,touched_at,chapter_id,due_on,due_time,remind_enabled,remind_every_minutes"
)
EVENT_COLUMNS = "id,title,notes,starts_on,ends_on,start_time,end_time,repeat,repeat_until,remind_minutes"


async def _roles(db) -> list[dict[str, Any]]:
    return await db.select(
        "threads_roles",
        "id,name,active,is_primary,archived,description",
        {"user_id": eq(db.user_id)},
        order="name",
    )


async def _own_thread(db, thread_id: UUID) -> dict[str, Any]:
    return await db.one("threads", THREAD_COLUMNS, {"id": eq(thread_id), "user_id": eq(db.user_id)}, "Thread")


def _add_months(day: date, months: int) -> date | None:
    """The same day of the month, `months` later, or None when that month is too short."""
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    try:
        return date(year, month + 1, day.day)
    except ValueError:
        return None


def occurrences(event: dict[str, Any], start: date, end: date) -> list[tuple[date, date]]:
    """Same rules as the Threads app (lib/calendar.ts)."""
    first = date.fromisoformat(event["starts_on"])
    span = date.fromisoformat(event["ends_on"]) - first
    until = event.get("repeat_until")
    last = min(end, date.fromisoformat(until)) if until else end
    repeat = event["repeat"]
    starts: list[date] = []
    if repeat == "never":
        if first <= end:
            starts.append(first)
    elif repeat in ("daily", "weekly"):
        step = 1 if repeat == "daily" else 7
        skip = max(0, -(-((start - span) - first).days // step))
        day = first + timedelta(days=skip * step)
        while day <= last:
            starts.append(day)
            day += timedelta(days=step)
    else:
        step = 1 if repeat == "monthly" else 12
        index = 0
        while True:
            year, month = divmod(first.year * 12 + first.month - 1 + index, 12)
            if date(year, month + 1, 1) > last:
                break
            day = _add_months(first, index)
            if day and day <= last:
                starts.append(day)
            index += step

    found = []
    for day in starts:
        finish = day + span
        ends_at_midnight = (event.get("end_time") or "").startswith("00:00") and finish > day
        shown = finish - timedelta(days=1) if ends_at_midnight else finish
        if shown >= start:
            found.append((day, finish))
    return found


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_roles() -> list[dict]:
        """Roles that group Threads. A thread needs at least one role."""
        return await _roles(await ctx.forge())

    @mcp.tool(annotations=ADD)
    async def create_role(name: str) -> dict:
        """Add a role. New roles start switched off; use set_role_active to show their threads."""
        db = await ctx.forge()
        return {"id": await db.rpc("threads_create_role", {"p_name": required_text(name, "Name", 200)})}

    @mcp.tool(annotations=CHANGE)
    async def set_role_active(role_id: UUID, active: bool) -> str:
        """Switch a role on or off in the Threads app."""
        db = await ctx.forge()
        await db.rpc("threads_set_role_active", {"p_id": str(role_id), "p_active": active})
        return "Role updated"

    @mcp.tool(annotations=READ)
    async def list_threads(
        status: Literal["open", "done", "all", "doing", "waiting", "blocked"] = "open",
        role_id: UUID | None = None,
        parent_id: UUID | None = None,
        search: str | None = None,
        limit: int = 100,
    ) -> list[dict]:
        """List threads (Forge's to-dos), newest activity first. `open` means not done."""
        db = await ctx.forge()
        filters = {"user_id": eq(db.user_id)}
        if status == "open":
            filters["status"] = "neq.done"
        elif status != "all":
            filters["status"] = eq(status)
        if parent_id:
            filters["parent_id"] = eq(parent_id)
        if search:
            filters["name"] = f"ilike.*{search}*"
        links = await db.select("threads_role_links", "thread_id,role_id", order="thread_id,role_id")
        if role_id:
            ids = [link["thread_id"] for link in links if link["role_id"] == str(role_id)]
            if not ids:
                return []
        else:
            ids = None
        threads = await db.select("threads", THREAD_COLUMNS, filters, order="touched_at.desc,id")
        if ids is not None:
            wanted = set(ids)
            threads = [t for t in threads if t["id"] in wanted]
        threads = threads[: max(1, limit)]
        names = {role["id"]: role["name"] for role in await _roles(db)}
        for thread in threads:
            thread["roles"] = [names.get(x["role_id"]) for x in links if x["thread_id"] == thread["id"]]
        return threads

    @mcp.tool(annotations=READ)
    async def get_thread(thread_id: UUID) -> dict:
        """One thread with its roles, child threads and log entries (newest first)."""
        db = await ctx.forge()
        thread = await _own_thread(db, thread_id)
        links = await db.select("threads_role_links", "role_id", {"thread_id": eq(thread_id)})
        names = {role["id"]: role["name"] for role in await _roles(db)}
        thread["roles"] = [{"id": x["role_id"], "name": names.get(x["role_id"])} for x in links]
        thread["children"] = await db.select(
            "threads",
            "id,name,status",
            {"parent_id": eq(thread_id), "user_id": eq(db.user_id)},
            order="touched_at.desc",
        )
        thread["log"] = await db.select(
            "threads_entries",
            "id,body,created_at,updated_at",
            {"thread_id": eq(thread_id)},
            order="updated_at.desc",
        )
        return thread

    @mcp.tool(annotations=ADD)
    async def create_thread(
        name: str,
        role_ids: list[UUID] | None = None,
        parent_id: UUID | None = None,
        note: str | None = None,
    ) -> dict:
        """Create a thread (a to-do). Give role_ids, or a parent_id to copy the parent's roles."""
        db = await ctx.forge()
        roles = [str(r) for r in role_ids or []]
        if parent_id:
            await _own_thread(db, parent_id)
            if not roles:
                links = await db.select("threads_role_links", "role_id", {"thread_id": eq(parent_id)})
                roles = [x["role_id"] for x in links]
        if not roles:
            raise ToolError("Give at least one role_id (see list_roles)")
        new_id = await db.rpc(
            "threads_create",
            {
                "p_name": required_text(name, "Name", 200),
                "p_role_ids": roles,
                "p_parent_id": str(parent_id) if parent_id else None,
                "p_note": note,
            },
        )
        return {"id": new_id}

    @mcp.tool(annotations=CHANGE)
    async def update_thread(
        thread_id: UUID,
        name: str | None = None,
        status: Status | None = None,
        role_ids: list[UUID] | None = None,
        chapter_id: UUID | None = None,
        clear_chapter: bool = False,
    ) -> dict:
        """Rename a thread, set its status (done completes it), its roles, or the book chapter it tracks."""
        db = await ctx.forge()
        await _own_thread(db, thread_id)
        tid = str(thread_id)
        if name is not None:
            await db.rpc("threads_rename", {"p_id": tid, "p_name": required_text(name, "Name", 200)})
        if status is not None:
            await db.rpc("threads_set_status", {"p_id": tid, "p_status": status})
        if role_ids is not None:
            await db.rpc("threads_set_roles", {"p_id": tid, "p_role_ids": [str(r) for r in role_ids]})
        if chapter_id is not None or clear_chapter:
            chapter = None if clear_chapter else str(chapter_id)
            await db.rpc("threads_set_chapter", {"p_id": tid, "p_chapter_id": chapter})
        return await _own_thread(db, thread_id)

    @mcp.tool(annotations=CHANGE)
    async def set_thread_deadline(
        thread_id: UUID,
        due_on: date | None = None,
        due_time: str | None = None,
        remind: bool = False,
        remind_every_minutes: int | None = None,
    ) -> dict:
        """Set a deadline (needs both due_on and due_time, HH:MM). Leave both empty to clear it."""
        db = await ctx.forge()
        await _own_thread(db, thread_id)
        await db.rpc(
            "threads_set_deadline",
            {
                "p_id": str(thread_id),
                "p_due_on": due_on.isoformat() if due_on else None,
                "p_due_time": clock(due_time),
                "p_remind_enabled": remind,
                "p_remind_every_minutes": remind_every_minutes,
            },
        )
        return await _own_thread(db, thread_id)

    @mcp.tool(annotations=ADD)
    async def add_thread_entry(thread_id: UUID, body: str) -> str:
        """Append a log entry to a thread."""
        db = await ctx.forge()
        await db.rpc(
            "threads_add_entry",
            {"p_thread_id": str(thread_id), "p_body": required_text(body, "Entry", 5000)},
        )
        return "Entry added"

    @mcp.tool(annotations=CHANGE)
    async def edit_thread_entry(entry_id: UUID, body: str) -> str:
        """Replace the text of a log entry."""
        db = await ctx.forge()
        await db.rpc(
            "threads_edit_entry", {"p_id": str(entry_id), "p_body": required_text(body, "Entry", 5000)}
        )
        return "Entry updated"

    @mcp.tool(annotations=CHANGE)
    async def delete_thread(thread_id: UUID) -> str:
        """Permanently delete a thread and its log. Refused while it has child threads."""
        db = await ctx.forge()
        await db.rpc("threads_delete_thread", {"p_id": str(thread_id)})
        return "Thread deleted"

    @mcp.tool(annotations=READ)
    async def list_events(from_day: date | None = None, to_day: date | None = None) -> list[dict]:
        """Calendar events between two days (default: the next 7), with repeats expanded."""
        db = await ctx.forge()
        start = from_day or ctx.today()
        end = to_day or start + timedelta(days=7)
        if end < start or (end - start).days > 400:
            raise ToolError("to_day must be on or after from_day, at most 400 days later")
        rows = await db.select(
            "threads_events", EVENT_COLUMNS, {"user_id": eq(db.user_id)}, order="starts_on,id"
        )
        found = [
            {**row, "occurs_on": day.isoformat(), "occurs_until": until.isoformat()}
            for row in rows
            for day, until in occurrences(row, start, end)
        ]
        return sorted(found, key=lambda e: (e["occurs_on"], e["start_time"] or "", e["title"]))

    @mcp.tool(annotations=CHANGE)
    async def save_event(
        event_id: UUID | None = None,
        title: str | None = None,
        notes: str | None = None,
        starts_on: date | None = None,
        ends_on: date | None = None,
        start_time: str | None = None,
        end_time: str | None = None,
        all_day: bool | None = None,
        repeat: Repeat | None = None,
        repeat_until: date | None = None,
        remind_minutes: int | None = None,
    ) -> dict:
        """Create a calendar event, or change one by passing event_id plus only what changes.

        Times are HH:MM; give start_time and end_time together. A new event without times is all day.
        Changing a repeating event changes every date.
        remind_minutes is minutes before the start; -1 removes the reminder.
        """
        db = await ctx.forge()
        if event_id:
            row = await db.one(
                "threads_events",
                EVENT_COLUMNS,
                {"id": eq(event_id), "user_id": eq(db.user_id)},
                "Event",
            )
        else:
            if not title or not starts_on:
                raise ToolError("A new event needs a title and starts_on")
            row = {
                "notes": "",
                "ends_on": None,
                "start_time": None,
                "end_time": None,
                "repeat": "never",
                "repeat_until": None,
                "remind_minutes": None,
            }
        row = dict(row)
        if title is not None:
            row["title"] = required_text(title, "Title", 200)
        if notes is not None:
            row["notes"] = notes
        if starts_on is not None:
            # Keep the event's length when only the start moves.
            if row.get("ends_on") and row.get("starts_on") and ends_on is None:
                length = date.fromisoformat(row["ends_on"]) - date.fromisoformat(row["starts_on"])
                row["ends_on"] = (starts_on + length).isoformat()
            row["starts_on"] = starts_on.isoformat()
        if ends_on is not None:
            row["ends_on"] = ends_on.isoformat()
        row["ends_on"] = row.get("ends_on") or row["starts_on"]
        if start_time is not None:
            row["start_time"] = clock(start_time)
        if end_time is not None:
            row["end_time"] = clock(end_time)
        if all_day:
            row["start_time"] = row["end_time"] = None
        if repeat is not None:
            row["repeat"] = repeat
        if repeat_until is not None:
            row["repeat_until"] = repeat_until.isoformat()
        if row["repeat"] == "never":
            row["repeat_until"] = None
        if remind_minutes is not None:
            row["remind_minutes"] = None if remind_minutes < 0 else remind_minutes
        saved = await db.rpc(
            "threads_save_event",
            {
                "p_id": str(event_id) if event_id else None,
                **{
                    f"p_{key}": row[key]
                    for key in (
                        "title",
                        "notes",
                        "starts_on",
                        "ends_on",
                        "start_time",
                        "end_time",
                        "repeat",
                        "repeat_until",
                        "remind_minutes",
                    )
                },
            },
        )
        return {"id": saved or str(event_id)}

    @mcp.tool(annotations=CHANGE)
    async def delete_event(event_id: UUID) -> str:
        """Permanently delete a calendar event (all its dates)."""
        db = await ctx.forge()
        await db.rpc("threads_delete_event", {"p_id": str(event_id)})
        return "Event deleted"
