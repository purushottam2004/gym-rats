from __future__ import annotations

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from mcp.server.mcpserver.exceptions import ToolError
from mcp_types import ToolAnnotations

READ = ToolAnnotations(read_only_hint=True, open_world_hint=False)
ADD = ToolAnnotations(read_only_hint=False, destructive_hint=False, open_world_hint=False)
CHANGE = ToolAnnotations(read_only_hint=False, destructive_hint=True, open_world_hint=False)


def today(zone: ZoneInfo) -> date:
    return datetime.now(zone).date()


def weekday(day: date) -> int:
    """Forge stores weekdays as JavaScript does: 0 is Sunday."""
    return day.isoweekday() % 7


def week_of(day: date) -> list[date]:
    monday = day - timedelta(days=day.weekday())
    return [monday + timedelta(days=i) for i in range(7)]


def clock(value: str | None) -> str | None:
    """Accept HH:MM (24 hour) and return it unchanged."""
    if value is None:
        return None
    try:
        return datetime.strptime(value, "%H:%M").strftime("%H:%M")
    except ValueError:
        raise ToolError(f"Time must be HH:MM in 24 hour form, got {value!r}") from None


def required_text(value: str, what: str, limit: int | None = None) -> str:
    trimmed = value.strip()
    if not trimmed:
        raise ToolError(f"{what} must contain text")
    if limit and len(trimmed) > limit:
        raise ToolError(f"{what} must be at most {limit} characters")
    return trimmed
