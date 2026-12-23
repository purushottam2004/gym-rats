"""Books and their chapters."""

from __future__ import annotations

from datetime import UTC, date, datetime
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError
from pydantic import BaseModel

from ..db import eq, in_
from ..util import ADD, CHANGE, READ, clock, required_text

BOOK_COLUMNS = "id,title,author,active,sort_order,created_at"
CHAPTER_COLUMNS = "id,book_id,title,sort_order,page_start,page_end,scheduled_on,due_time,completed_at"


class Chapter(BaseModel):
    title: str
    page_start: int | None = None
    page_end: int | None = None


async def _book(db, book_id) -> dict:
    return await db.one("books", BOOK_COLUMNS, {"id": eq(book_id), "user_id": eq(db.user_id)}, "Book")


async def _chapter(db, chapter_id: UUID) -> dict:
    chapter = await db.one("book_chapters", CHAPTER_COLUMNS, {"id": eq(chapter_id)}, "Chapter")
    await _book(db, chapter["book_id"])  # group friends' chapters are readable, not ours
    return chapter


def _rows(book_id: str, chapters: list[Chapter], first: int) -> list[dict]:
    return [
        {
            "book_id": book_id,
            "title": required_text(c.title, "Chapter title"),
            "sort_order": first + i,
            "page_start": c.page_start,
            "page_end": c.page_end,
        }
        for i, c in enumerate(chapters)
    ]


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_books(include_chapters: bool = False, include_archived: bool = False) -> list[dict]:
        """Books with reading progress; set include_chapters for chapter ids and schedules."""
        db = await ctx.forge()
        filters = {"user_id": eq(db.user_id)}
        if not include_archived:
            filters["active"] = eq(True)
        books = await db.select("books", BOOK_COLUMNS, filters, order="sort_order,created_at")
        if not books:
            return []
        chapters = await db.select(
            "book_chapters",
            CHAPTER_COLUMNS,
            {"book_id": in_(b["id"] for b in books)},
            order="sort_order,created_at",
        )
        for book in books:
            mine = [c for c in chapters if c["book_id"] == book["id"]]
            book["chapters_total"] = len(mine)
            book["chapters_done"] = sum(1 for c in mine if c["completed_at"])
            if include_chapters:
                book["chapters"] = mine
        return books

    @mcp.tool(annotations=ADD)
    async def create_book(
        title: str, author: str | None = None, chapters: list[Chapter] | None = None
    ) -> dict:
        """Add a book, optionally with its chapters. It is not shared with groups."""
        db = await ctx.forge()
        book = (
            await db.insert(
                "books",
                {
                    "user_id": db.user_id,
                    "title": required_text(title, "Title"),
                    "author": (author or "").strip() or None,
                },
            )
        )[0]
        if chapters:
            await db.insert("book_chapters", _rows(book["id"], chapters, 0))
        return {"id": book["id"], "chapters": len(chapters or [])}

    @mcp.tool(annotations=CHANGE)
    async def update_book(
        book_id: UUID, title: str | None = None, author: str | None = None, active: bool | None = None
    ) -> dict:
        """Change a book. active=false archives it."""
        db = await ctx.forge()
        changes: dict = {}
        if title is not None:
            changes["title"] = required_text(title, "Title")
        if author is not None:
            changes["author"] = author.strip() or None
        if active is not None:
            changes["active"] = active
        if not changes:
            raise ToolError("Nothing to change")
        return await db.update("books", changes, {"id": eq(book_id), "user_id": eq(db.user_id)}, "Book")

    @mcp.tool(annotations=ADD)
    async def add_chapters(book_id: UUID, chapters: list[Chapter]) -> list[dict]:
        """Append chapters to a book."""
        db = await ctx.forge()
        await _book(db, book_id)
        if not chapters:
            raise ToolError("Give at least one chapter")
        last = await db.select(
            "book_chapters", "sort_order", {"book_id": eq(book_id)}, order="sort_order.desc", limit=1
        )
        return await db.insert(
            "book_chapters", _rows(str(book_id), chapters, last[0]["sort_order"] + 1 if last else 0)
        )

    @mcp.tool(annotations=CHANGE)
    async def update_chapter(
        chapter_id: UUID,
        title: str | None = None,
        completed: bool | None = None,
        scheduled_on: date | None = None,
        due_time: str | None = None,
        clear_schedule: bool = False,
    ) -> dict:
        """Rename a chapter, mark it read, or schedule it (scheduled_on and due_time HH:MM together)."""
        db = await ctx.forge()
        await _chapter(db, chapter_id)
        changes: dict = {}
        if title is not None:
            changes["title"] = required_text(title, "Title")
        if completed is not None:
            changes["completed_at"] = datetime.now(UTC).isoformat() if completed else None
        if clear_schedule:
            changes.update(scheduled_on=None, due_time=None)
        elif scheduled_on is not None or due_time is not None:
            if scheduled_on is None or due_time is None:
                raise ToolError("Give scheduled_on and due_time together")
            changes.update(scheduled_on=scheduled_on.isoformat(), due_time=clock(due_time))
        if not changes:
            raise ToolError("Nothing to change")
        return await db.update("book_chapters", changes, {"id": eq(chapter_id)}, "Chapter")

    @mcp.tool(annotations=CHANGE)
    async def delete_chapter(chapter_id: UUID) -> str:
        """Permanently delete a chapter."""
        db = await ctx.forge()
        await _chapter(db, chapter_id)
        await db.delete("book_chapters", {"id": eq(chapter_id)})
        return "Chapter deleted"
