import asyncio
import json
from datetime import date

import httpx2
import pytest
from fake_supabase import FakeSupabase
from mcp import Client

from forge_mcp import auth
from forge_mcp.config import load_config
from forge_mcp.server import build_server
from forge_mcp.tools.threads import occurrences
from forge_mcp.util import weekday

DAY = "2026-12-24"
ENV = {"SUPABASE_URL": "http://fake", "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_x"}


@pytest.fixture
def world(tmp_path, monkeypatch):
    """A signed-in user (me) and a group friend whose rows must never be touched."""
    monkeypatch.setenv("FORGE_MCP_HOME", str(tmp_path))
    fake = FakeSupabase()
    me, token = fake.add_user()
    friend, _ = fake.add_user()
    http = httpx2.AsyncClient(transport=httpx2.ASGITransport(app=fake.app), base_url="http://fake")
    config = load_config(ENV)
    auth._save_session(config, {"user": {"id": me}, "access_token": token, "refresh_token": "r"})
    server = build_server(config, http, web=False)
    return fake, server, me, friend


def run(server, *calls):
    """Call tools through the MCP protocol; returns (is_error, data) for each."""

    async def go():
        results = []
        async with Client(server) as client:
            for name, args in calls:
                result = await client.call_tool(name, args)
                text = "".join(getattr(c, "text", "") for c in result.content)
                data = result.structured_content
                if isinstance(data, dict) and set(data) == {"result"}:
                    data = data["result"]
                if data is None and not result.is_error:
                    data = json.loads(text) if text[:1] in "[{" else text
                results.append((result.is_error, text if result.is_error else data))
        return results

    return asyncio.run(go())


def both(fake, table, me, friend, **values):
    return fake.row(table, user_id=me, **values), fake.row(table, user_id=friend, **values)


def test_every_read_shows_only_my_rows(world):
    fake, server, me, friend = world
    both(fake, "threads", me, friend, name="t", status="doing", touched_at="2026")
    both(fake, "threads_roles", me, friend, name="r", active=True)
    both(fake, "threads_events", me, friend, title="e", starts_on=DAY, ends_on=DAY, repeat="never")
    both(
        fake,
        "habits",
        me,
        friend,
        name="h",
        recurrence="per_day",
        frequency=1,
        weekdays=[4],
        active=True,
        sort_order=0,
    )
    both(fake, "habit_sections", me, friend, name="s", sort_order=0)
    both(fake, "books", me, friend, title="b", active=True, sort_order=0)
    lift = fake.row("lifts", name="Squat")
    both(fake, "sets", me, friend, lift_id=lift["id"], logged_on=DAY, attempt=1, reps=5, load_kg=100)
    both(fake, "weekday_lifts", me, friend, lift_id=lift["id"], weekday=4, position=0)
    both(fake, "day_lifts", me, friend, lift_id=lift["id"], logged_on=DAY, position=0)
    food, _ = both(fake, "foods", me, friend, name="egg", measure="unit", basis="per_100", is_other=False)
    both(fake, "intakes", me, friend, food_id=food["id"], amount=1, logged_on=DAY)
    both(fake, "diary_workspaces", me, friend, name="w")
    both(fake, "diary_notes", me, friend, title="n", html="<p>hello</p>")

    results = run(
        server,
        ("list_threads", {}),
        ("list_roles", {}),
        ("list_events", {"from_day": DAY}),
        ("list_habits", {"day": DAY}),
        ("list_habit_sections", {}),
        ("list_books", {}),
        ("get_sets", {"from_day": DAY, "to_day": DAY}),
        ("list_foods", {}),
        ("list_workspaces", {}),
    )
    for failed, data in results:
        assert not failed, data
        assert len(data) == 1, data
    (_, plan), (_, diet) = run(server, ("get_lift_plan", {"day": DAY}), ("get_diet_day", {"day": DAY}))
    assert len(plan["weekly"]) == 1 and len(plan["this_day_only"]) == 1
    assert len(diet["intakes"]) == 1


def test_cannot_touch_a_friends_rows(world):
    fake, server, me, friend = world
    thread = fake.row("threads", user_id=friend, name="t", status="doing", touched_at="2026")
    habit = fake.row("habits", user_id=friend, name="h", recurrence="per_day", frequency=1, weekdays=[1])
    book = fake.row("books", user_id=friend, title="b")
    chapter = fake.row("book_chapters", book_id=book["id"], title="c", sort_order=0)
    note = fake.row("diary_notes", user_id=friend, title="n", html="x", parent_id="p")
    food = fake.row("foods", user_id=friend, name="f", measure="g", basis="per_100", is_other=False)
    intake = fake.row("intakes", user_id=friend, food_id=food["id"], amount=1, logged_on=DAY)
    before = json.dumps(fake.tables, sort_keys=True)
    results = run(
        server,
        ("get_thread", {"thread_id": thread["id"]}),
        ("update_thread", {"thread_id": thread["id"], "status": "done"}),
        ("bump_habit", {"habit_id": habit["id"]}),
        ("update_habit", {"habit_id": habit["id"], "name": "z"}),
        ("add_chapters", {"book_id": book["id"], "chapters": [{"title": "z"}]}),
        ("update_chapter", {"chapter_id": chapter["id"], "completed": True}),
        ("delete_chapter", {"chapter_id": chapter["id"]}),
        ("get_note", {"note_id": note["id"]}),
        ("update_note", {"note_id": note["id"], "html": "z"}),
        ("delete_note", {"note_id": note["id"]}),
        ("log_intake", {"food_id": food["id"], "amount": 1}),
        ("delete_intake", {"intake_id": intake["id"]}),
    )
    assert all(failed for failed, _ in results), results
    assert json.dumps(fake.tables, sort_keys=True) == before
    assert fake.rpcs == []


def test_update_food_changes_only_what_is_named(world):
    fake, server, me, friend = world
    fat = fake.row("nutrients", name="Fat", unit="g")
    protein = fake.row("nutrients", name="Protein", unit="g")
    food = fake.row("foods", user_id=me, name="egg", measure="unit", basis="per_100", is_other=False)
    theirs = fake.row("foods", user_id=friend, name="f", measure="g", basis="per_100", is_other=False)
    fake.row("food_nutrients", food_id=food["id"], nutrient_id=fat["id"], amount=40.8)
    fake.row("food_nutrients", food_id=food["id"], nutrient_id=protein["id"], amount=6.3)
    fix = [{"nutrient_id": fat["id"], "amount": 4.8}]
    (failed, data), (refused, _) = run(
        server,
        ("update_food", {"food_id": food["id"], "name": "Eggs", "nutrients": fix}),
        ("update_food", {"food_id": theirs["id"], "nutrients": fix}),
    )
    assert not failed, data
    assert refused
    assert data["name"] == "Eggs"
    amounts = {(r["food_id"], r["nutrient_id"]): r["amount"] for r in fake.tables["food_nutrients"]}
    assert amounts == {(food["id"], fat["id"]): 4.8, (food["id"], protein["id"]): 6.3}


def test_habit_reminders_follow_the_app(world):
    fake, server, _, _ = world
    ((failed, habit),) = run(server, ("create_habit", {"name": "h", "remind_first_time": "8:00"}))
    assert not failed, habit
    stored = fake.tables["habits"][0]

    def reminder():
        return tuple(stored[k] for k in ("remind_enabled", "remind_first_time", "remind_every_minutes"))

    assert reminder() == (True, "08:00", None)
    for args, expected in [
        ({"remind_every_minutes": 30}, (True, "08:00", 30)),
        ({"remind_first_time": "20:00"}, (True, "20:00", 30)),
        ({"remind_every_minutes": 0}, (True, "20:00", None)),
        ({"remind_enabled": False}, (False, None, None)),
    ]:
        ((failed, data),) = run(server, ("update_habit", {"habit_id": habit["id"], **args}))
        assert not failed, data
        assert reminder() == expected
    for args in [
        {"remind_enabled": True},
        {"remind_every_minutes": 30},
        {"remind_first_time": "25:00"},
        {"remind_first_time": "09:00", "remind_every_minutes": 2},
        {"remind_enabled": False, "remind_first_time": "09:00"},
    ]:
        ((refused, _),) = run(server, ("update_habit", {"habit_id": habit["id"], **args}))
        assert refused, args
    assert reminder() == (False, None, None)


def test_habit_counts_follow_the_app(world):
    fake, server, me, _ = world
    habit = fake.row(
        "habits", user_id=me, name="h", recurrence="per_week", frequency=2, weekdays=[0], active=True
    )
    hid = habit["id"]
    (_, one), (_, two), (_, back) = run(
        server,
        ("bump_habit", {"habit_id": hid, "day": "2026-12-21"}),
        ("bump_habit", {"habit_id": hid, "day": "2026-12-22"}),
        ("bump_habit", {"habit_id": hid, "day": "2026-12-22", "delta": -1}),
    )
    assert (one["done"], two["done"], back["done"]) == (1, 2, 1)
    assert all(row["completed_at"] is None for row in fake.tables["habit_day_counts"])
    assert [row["logged_on"] for row in fake.tables["habit_day_counts"]] == ["2026-12-21"]


def test_food_linked_habit_uses_the_database_function(world):
    fake, server, me, _ = world
    habit = fake.row(
        "habits",
        user_id=me,
        name="h",
        recurrence="per_day",
        frequency=1,
        weekdays=[4],
        food_id="f",
        food_amount=1,
    )
    ((failed, data),) = run(server, ("bump_habit", {"habit_id": habit["id"], "day": DAY}))
    assert not failed, data
    assert fake.rpcs == [("bump_habit_linked_intake", {"p_habit_id": habit["id"], "p_logged_on": DAY})]


def test_writes_use_real_columns_and_functions(world):
    fake, server, me, _ = world
    role = fake.row("threads_roles", user_id=me, name="r", active=True)
    nutrient = fake.row("nutrients", name="Protein", unit="g")
    lift = fake.row("lifts", name="Squat")
    results = run(
        server,
        ("create_thread", {"name": "a", "role_ids": [role["id"]]}),
        ("create_role", {"name": "x"}),
        ("set_role_active", {"role_id": role["id"], "active": False}),
        ("save_event", {"title": "e", "starts_on": DAY, "start_time": "09:00", "end_time": "10:00"}),
        ("create_habit", {"name": "h", "weekdays": [1, 2]}),
        ("create_habit_section", {"name": "s"}),
        ("create_book", {"title": "b", "chapters": [{"title": "one"}]}),
        ("create_lift", {"name": "Row"}),
        ("log_set", {"lift_id": lift["id"], "reps": 5, "load_kg": 60, "day": DAY}),
        ("log_set", {"lift_id": lift["id"], "reps": 5, "load_kg": 60, "day": DAY}),
        ("add_planned_lift", {"lift_id": lift["id"], "weekday": 4}),
        (
            "create_food",
            {"name": "egg", "measure": "unit", "nutrients": [{"nutrient_id": nutrient["id"], "amount": 6}]},
        ),
        ("log_other_food", {"name": "meal", "nutrients": [{"nutrient_id": nutrient["id"], "amount": 6}]}),
        ("set_nutrient_goal", {"nutrient_id": nutrient["id"], "min_amount": 100}),
        ("create_workspace", {"name": "w"}),
    )
    assert not [data for failed, data in results if failed]
    assert [row["attempt"] for row in fake.tables["sets"]] == [1, 2]


def test_diet_totals(world):
    fake, server, me, _ = world
    protein = fake.row("nutrients", name="Protein", unit="g")
    food = fake.row("foods", user_id=me, name="paneer", measure="g", basis="per_100", is_other=False)
    fake.row("food_nutrients", food_id=food["id"], nutrient_id=protein["id"], amount=18)
    fake.row("intakes", user_id=me, food_id=food["id"], amount=200, logged_on=DAY)
    ((failed, data),) = run(server, ("get_diet_day", {"day": DAY}))
    assert not failed, data
    assert data["nutrients"][0]["total"] == 36


def test_notes(world):
    fake, server, me, _ = world
    root = fake.row("diary_notes", user_id=me, workspace_id="w", title="root", html="")
    ((_, made),) = run(server, ("create_note", {"parent_id": root["id"], "title": "c", "html": "<p>a</p>"}))
    results = run(
        server,
        ("append_to_note", {"note_id": made["id"], "html": "<p>b</p>"}),
        ("get_note", {"note_id": made["id"]}),
        ("delete_note", {"note_id": root["id"]}),
    )
    assert results[1][1]["html"] == "<p>a</p><p>b</p>"
    assert results[2][0], "the root note must not be deletable"


def test_repeating_events_match_the_app():
    monthly = {
        "starts_on": "2026-01-31",
        "ends_on": "2026-01-31",
        "repeat": "monthly",
        "repeat_until": None,
        "end_time": None,
    }
    days = [d.isoformat() for d, _ in occurrences(monthly, date(2026, 1, 1), date(2026, 5, 31))]
    assert days == ["2026-01-31", "2026-03-31", "2026-05-31"]
    weekly = {**monthly, "starts_on": "2026-01-01", "ends_on": "2026-01-02", "repeat": "weekly"}
    days = [d.isoformat() for d, _ in occurrences(weekly, date(2026, 1, 9), date(2026, 1, 15))]
    assert days == ["2026-01-08", "2026-01-15"]
    assert weekday(date(2026, 12, 27)) == 0  # Sunday


def test_secret_keys_are_refused():
    with pytest.raises(RuntimeError):
        load_config({**ENV, "SUPABASE_PUBLISHABLE_KEY": "sb_secret_x"})


def test_every_tool_runs_on_my_own_rows(world):
    fake, server, me, _ = world
    role = fake.row("threads_roles", user_id=me, name="r", active=True)
    thread = fake.row("threads", user_id=me, name="t", status="doing", touched_at="2026")
    event = fake.row(
        "threads_events", user_id=me, title="e", notes="", starts_on=DAY, ends_on="2026-12-25", repeat="never"
    )
    habit = fake.row(
        "habits",
        user_id=me,
        name="h",
        recurrence="per_day",
        frequency=1,
        weekdays=[4],
        active=True,
        sort_order=0,
    )
    book = fake.row("books", user_id=me, title="b", active=True, sort_order=0)
    chapter = fake.row("book_chapters", book_id=book["id"], title="c", sort_order=0)
    lift = fake.row("lifts", name="Squat")
    a_set = fake.row("sets", user_id=me, lift_id=lift["id"], logged_on=DAY, attempt=1, reps=5, load_kg=1)
    fake.row("weekday_lifts", user_id=me, lift_id=lift["id"], weekday=4, position=0)
    food = fake.row("foods", user_id=me, name="egg", measure="unit", basis="per_100", is_other=False)
    intake = fake.row("intakes", user_id=me, food_id=food["id"], amount=1, logged_on=DAY)
    root = fake.row("diary_notes", user_id=me, workspace_id="w", title="root", html="")
    child = fake.row("diary_notes", user_id=me, workspace_id="w", title="c", html="", parent_id=root["id"])
    tid = thread["id"]
    calls = [
        ("get_thread", {"thread_id": tid}),
        (
            "update_thread",
            {
                "thread_id": tid,
                "name": "n",
                "status": "done",
                "role_ids": [role["id"]],
                "clear_chapter": True,
            },
        ),
        ("set_thread_deadline", {"thread_id": tid, "due_on": DAY, "due_time": "18:00"}),
        ("add_thread_entry", {"thread_id": tid, "body": "x"}),
        ("edit_thread_entry", {"entry_id": tid, "body": "y"}),
        ("delete_thread", {"thread_id": tid}),
        ("save_event", {"event_id": event["id"], "starts_on": "2026-12-28"}),
        ("delete_event", {"event_id": event["id"]}),
        ("update_habit", {"habit_id": habit["id"], "name": "z"}),
        ("update_book", {"book_id": book["id"], "active": False}),
        ("add_chapters", {"book_id": book["id"], "chapters": [{"title": "two"}]}),
        (
            "update_chapter",
            {"chapter_id": chapter["id"], "completed": True, "scheduled_on": DAY, "due_time": "07:00"},
        ),
        ("delete_chapter", {"chapter_id": chapter["id"]}),
        ("list_lifts", {"search": "squ"}),
        ("list_muscles", {}),
        ("update_set", {"set_id": a_set["id"], "reps": 8}),
        ("delete_set", {"set_id": a_set["id"]}),
        ("remove_planned_lift", {"lift_id": lift["id"], "weekday": 4}),
        ("list_nutrients", {}),
        ("delete_intake", {"intake_id": intake["id"]}),
        ("list_notes", {"parent_id": root["id"]}),
        ("update_note", {"note_id": child["id"], "title": "d", "html": "<p/>"}),
        ("move_note", {"note_id": child["id"], "new_parent_id": root["id"]}),
        ("search_notes", {"query": "hello"}),
        ("delete_note", {"note_id": child["id"]}),
    ]
    results = run(server, *calls)
    assert not [(c[0], d) for c, (failed, d) in zip(calls, results, strict=True) if failed]
    moved = next(args for name, args in fake.rpcs if name == "threads_save_event")
    assert (moved["p_starts_on"], moved["p_ends_on"]) == ("2026-12-28", "2026-12-29")

    tools_elsewhere = {
        "list_threads",
        "list_roles",
        "list_events",
        "list_habits",
        "list_habit_sections",
        "list_books",
        "get_sets",
        "list_foods",
        "list_workspaces",
        "get_lift_plan",
        "get_diet_day",
        "bump_habit",
        "create_thread",
        "create_role",
        "set_role_active",
        "create_habit",
        "create_habit_section",
        "create_book",
        "create_lift",
        "log_set",
        "add_planned_lift",
        "create_food",
        "update_food",
        "log_other_food",
        "set_nutrient_goal",
        "create_workspace",
        "create_note",
        "append_to_note",
        "get_note",
        "log_intake",
    }

    async def names():
        async with Client(server) as client:
            return {tool.name for tool in (await client.list_tools()).tools}

    assert asyncio.run(names()) == tools_elsewhere | {name for name, _ in calls}


def test_log_intake_and_signed_out(world):
    fake, server, me, _ = world
    food = fake.row("foods", user_id=me, name="egg", measure="unit", basis="per_100", is_other=False)
    ((failed, data),) = run(server, ("log_intake", {"food_id": food["id"], "amount": 2}))
    assert not failed, data
    auth.session_path().unlink()
    ((failed, message),) = run(server, ("list_roles", {}))
    assert failed and "login" in message


def test_workspace_rename_and_search_use_database_functions(world):
    fake, server, me, _ = world
    root = fake.row("diary_notes", user_id=me, workspace_id="w", title="root", html="")
    results = run(
        server,
        ("update_note", {"note_id": root["id"], "title": "Home"}),
        ("search_notes", {"query": "two words"}),
    )
    assert not [data for failed, data in results if failed]
    assert fake.rpcs == [
        ("diary_rename_workspace", {"p_workspace": "w", "p_name": "Home"}),
        ("diary_search", {"p_query": "two words"}),
    ]
