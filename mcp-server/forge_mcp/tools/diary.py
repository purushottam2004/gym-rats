"""Diary: workspaces holding a tree of HTML notes."""

from __future__ import annotations

import time
from datetime import UTC, datetime
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError

from ..db import eq
from ..util import ADD, CHANGE, READ, required_text

LINK_COLUMNS = "id,workspace_id,parent_id,title,updated_at"
NOTE_COLUMNS = f"{LINK_COLUMNS},html"
MAX_HTML_BYTES = 2_000_000


def _check_html(body: str) -> str:
    if len(body.encode()) > MAX_HTML_BYTES:
        raise ToolError("Note is too large (2 MB limit)")
    return body


async def _note(db, note_id: UUID, columns: str = NOTE_COLUMNS) -> dict:
    return await db.one("diary_notes", columns, {"id": eq(note_id), "user_id": eq(db.user_id)}, "Note")


async def _save(db, note_id: UUID, changes: dict, version: str | None = None) -> None:
    """With a version, write only if nobody has saved the note since it was read (as the app does)."""
    changes["updated_at"] = datetime.now(UTC).isoformat()
    filters = {"id": eq(note_id), "user_id": eq(db.user_id)}
    what = "Note"
    if version:
        filters["updated_at"] = eq(version)
        what = "Note (it changed meanwhile, read it again)"
    await db.update("diary_notes", changes, filters, what)


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_workspaces() -> list[dict]:
        """Diary workspaces, each with the id of its root note."""
        db = await ctx.forge()
        spaces = await db.select(
            "diary_workspaces", "id,name", {"user_id": eq(db.user_id)}, order="position,created_at"
        )
        roots = await db.select(
            "diary_notes", "id,workspace_id", {"user_id": eq(db.user_id), "parent_id": "is.null"}, order="id"
        )
        root_of = {r["workspace_id"]: r["id"] for r in roots}
        for space in spaces:
            space["root_note_id"] = root_of.get(space["id"])
        return spaces

    @mcp.tool(annotations=ADD)
    async def create_workspace(name: str) -> dict:
        """Create a Diary workspace with its root note."""
        db = await ctx.forge()
        return {"id": await db.rpc("diary_create_workspace", {"p_name": required_text(name, "Name", 200)})}

    @mcp.tool(annotations=READ)
    async def list_notes(parent_id: UUID) -> list[dict]:
        """Child notes of a note (start from a workspace's root_note_id)."""
        db = await ctx.forge()
        return await db.select(
            "diary_notes",
            LINK_COLUMNS,
            {"parent_id": eq(parent_id), "user_id": eq(db.user_id)},
            order="position,created_at",
        )

    @mcp.tool(annotations=READ)
    async def search_notes(query: str) -> list[dict]:
        """Find notes whose title or visible text contains every word of the query (up to 50)."""
        db = await ctx.forge()
        # The database function runs under row level security, which limits notes to their owner.
        return await db.rpc("diary_search", {"p_query": required_text(query, "Query", 200)})

    @mcp.tool(annotations=READ)
    async def get_note(note_id: UUID) -> dict:
        """A note's title and HTML body, plus its child notes."""
        db = await ctx.forge()
        note = await _note(db, note_id)
        note["children"] = await db.select(
            "diary_notes",
            "id,title",
            {"parent_id": eq(note_id), "user_id": eq(db.user_id)},
            order="position,created_at",
        )
        return note

    @mcp.tool(annotations=ADD)
    async def create_note(parent_id: UUID, title: str, html: str = "") -> dict:
        """Create a note under another note. Body is HTML; scripts never run."""
        db = await ctx.forge()
        parent = await _note(db, parent_id, "id,workspace_id")
        rows = await db.insert(
            "diary_notes",
            {
                "user_id": db.user_id,
                "workspace_id": parent["workspace_id"],
                "parent_id": str(parent_id),
                "title": title.strip(),
                "html": _check_html(html),
                "position": int(time.time()),
            },
        )
        return {"id": rows[0]["id"]}

    @mcp.tool(annotations=ADD)
    async def append_to_note(note_id: UUID, html: str) -> str:
        """Add HTML to the end of a note, keeping what is there."""
        db = await ctx.forge()
        note = await _note(db, note_id)
        body = _check_html(note["html"] + required_text(html, "HTML"))
        await _save(db, note_id, {"html": body}, note["updated_at"])
        return "Appended"

    @mcp.tool(annotations=CHANGE)
    async def update_note(note_id: UUID, title: str | None = None, html: str | None = None) -> str:
        """Change a note's title or REPLACE its whole body.

        Read it first and keep its diary-note: and diary-file: links.
        """
        db = await ctx.forge()
        if title is None and html is None:
            raise ToolError("Nothing to change")
        note = await _note(db, note_id, "id,parent_id,workspace_id")
        changes: dict = {}
        if html is not None:
            changes["html"] = _check_html(html)
        if title is not None:
            if note["parent_id"] is None:
                # A workspace and its root note share one name.
                await db.rpc(
                    "diary_rename_workspace",
                    {"p_workspace": note["workspace_id"], "p_name": required_text(title, "Title", 200)},
                )
            else:
                changes["title"] = title.strip()
        if changes:
            await _save(db, note_id, changes)
        return "Saved"

    @mcp.tool(annotations=CHANGE)
    async def move_note(note_id: UUID, new_parent_id: UUID) -> str:
        """Move a note, with everything inside it, under another note (in any workspace)."""
        db = await ctx.forge()
        await _note(db, note_id, "id")
        await _note(db, new_parent_id, "id")
        await db.rpc("diary_move_note", {"p_note": str(note_id), "p_parent": str(new_parent_id)})
        return "Moved"

    @mcp.tool(annotations=CHANGE)
    async def delete_note(note_id: UUID) -> str:
        """Permanently delete a note AND every note inside it. A workspace's root note cannot be deleted."""
        db = await ctx.forge()
        note = await _note(db, note_id, "id,parent_id")
        if note["parent_id"] is None:
            raise ToolError("This is a workspace's root note; it cannot be deleted")
        await db.delete("diary_notes", {"id": eq(note_id), "user_id": eq(db.user_id)})
        return "Note deleted"
