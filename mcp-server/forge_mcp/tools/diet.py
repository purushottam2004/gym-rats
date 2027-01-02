"""Food catalogue, intakes, nutrient totals and goals."""

from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import UUID

from mcp.server.mcpserver.exceptions import ToolError
from pydantic import BaseModel

from ..db import eq, in_
from ..util import ADD, CHANGE, READ, required_text


class NutrientAmount(BaseModel):
    nutrient_id: UUID
    amount: float


def basis_size(measure: str, basis: str) -> int:
    """How much food the stored nutrient amounts describe (lib/nutrition.ts)."""
    if measure == "unit":
        return 1
    return 1000 if basis == "per_kg" else 100


async def _nutrients(db) -> dict[str, dict]:
    rows = await db.select("nutrients", "id,name,unit", order="name,id")
    return {r["id"]: r for r in rows}


async def _food_nutrients(db, food_ids) -> dict[str, list[dict]]:
    ids = sorted(set(food_ids))
    found: dict[str, list[dict]] = {i: [] for i in ids}
    # Chunked so the request URL stays short.
    for start in range(0, len(ids), 100):
        rows = await db.select(
            "food_nutrients",
            "food_id,nutrient_id,amount",
            {"food_id": in_(ids[start : start + 100])},
            order="food_id,nutrient_id",
        )
        for row in rows:
            found[row["food_id"]].append(row)
    return found


def _amounts(items: list[NutrientAmount]) -> list[dict]:
    if any(i.amount < 0 for i in items):
        raise ToolError("Nutrient amounts cannot be negative")
    return [{"nutrient_id": str(i.nutrient_id), "amount": i.amount} for i in items]


def register(mcp, ctx) -> None:
    @mcp.tool(annotations=READ)
    async def list_nutrients() -> list[dict]:
        """Nutrients Forge tracks, with units and ids."""
        return list((await _nutrients(await ctx.forge())).values())

    @mcp.tool(annotations=READ)
    async def list_foods(search: str | None = None, limit: int = 100) -> list[dict]:
        """Your food catalogue with nutrients per 100 g/ml, per kg or per unit."""
        db = await ctx.forge()
        filters = {"user_id": eq(db.user_id), "is_other": eq(False)}
        if search:
            filters["name"] = f"ilike.*{search}*"
        foods = await db.select(
            "foods", "id,name,measure,basis", filters, order="name,id", limit=max(1, limit)
        )
        nutrients = await _nutrients(db)
        per_food = await _food_nutrients(db, (f["id"] for f in foods))
        for food in foods:
            food["nutrients"] = [
                {**nutrients.get(n["nutrient_id"], {}), "amount": n["amount"]} for n in per_food[food["id"]]
            ]
        return foods

    @mcp.tool(annotations=ADD)
    async def create_food(
        name: str,
        measure: Literal["g", "ml", "unit"],
        nutrients: list[NutrientAmount],
        basis: Literal["per_100", "per_kg"] = "per_100",
    ) -> dict:
        """Add a food to your catalogue. Amounts are per basis (per unit when measure is unit)."""
        db = await ctx.forge()
        new_id = await db.rpc(
            "create_food",
            {
                "p_name": required_text(name, "Name"),
                "p_measure": measure,
                "p_basis": basis,
                "p_nutrients": _amounts(nutrients),
            },
        )
        return {"id": new_id}

    @mcp.tool(annotations=CHANGE)
    async def update_food(
        food_id: UUID, name: str | None = None, nutrients: list[NutrientAmount] | None = None
    ) -> dict:
        """Rename a food or correct its nutrient amounts (per its basis, or per unit).

        Only the nutrients listed change. Days already logged with this food, and compositions made
        from it, show the new values. A composition's own nutrients come from its parts.
        """
        db = await ctx.forge()
        mine = {"id": eq(food_id), "user_id": eq(db.user_id)}
        await db.one("foods", "id", mine, "Food")
        if name is None and not nutrients:
            raise ToolError("Nothing to change")
        changes = {"name": required_text(name, "Name")} if name is not None else {}
        if nutrients:
            rows = [{"food_id": str(food_id), **n} for n in _amounts(nutrients)]
            await db.upsert("food_nutrients", rows, "food_id,nutrient_id")
        if changes:
            await db.update("foods", changes, mine, "Food")
        food = await db.one("foods", "id,name,measure,basis", mine, "Food")
        known = await _nutrients(db)
        per_food = await _food_nutrients(db, [food["id"]])
        food["nutrients"] = [
            {**known.get(n["nutrient_id"], {}), "amount": n["amount"]} for n in per_food[food["id"]]
        ]
        return food

    @mcp.tool(annotations=READ)
    async def get_diet_day(day: date | None = None) -> dict:
        """What was eaten on a day, nutrient totals, and your min/max goals."""
        db = await ctx.forge()
        day = day or ctx.today()
        intakes = await db.select(
            "intakes",
            "id,food_id,amount,source_habit_id",
            {"user_id": eq(db.user_id), "logged_on": eq(day)},
            order="created_at,id",
        )
        ids = sorted({i["food_id"] for i in intakes})
        foods = {}
        if ids:
            rows = await db.select("foods", "id,name,measure,basis,is_other", {"id": in_(ids)}, order="id")
            foods = {f["id"]: f for f in rows}
        per_food = await _food_nutrients(db, ids)
        nutrients = await _nutrients(db)
        goals = await db.select(
            "nutrient_goals",
            "nutrient_id,min_amount,max_amount",
            {"user_id": eq(db.user_id)},
            order="nutrient_id",
        )
        totals: dict[str, float] = {}
        eaten = []
        for intake in intakes:
            food = foods.get(intake["food_id"], {})
            eaten.append({**intake, "food": food.get("name"), "measure": food.get("measure")})
            if not food:
                continue
            share = float(intake["amount"]) / basis_size(food["measure"], food["basis"])
            for row in per_food.get(intake["food_id"], []):
                totals[row["nutrient_id"]] = totals.get(row["nutrient_id"], 0) + share * float(row["amount"])
        goal_by_id = {g["nutrient_id"]: g for g in goals}
        summary = [
            {
                "nutrient_id": key,
                "name": nutrients.get(key, {}).get("name"),
                "unit": nutrients.get(key, {}).get("unit"),
                "total": round(totals.get(key, 0), 1),
                "min": goal_by_id.get(key, {}).get("min_amount"),
                "max": goal_by_id.get(key, {}).get("max_amount"),
            }
            for key in sorted(
                set(totals) | set(goal_by_id), key=lambda k: nutrients.get(k, {}).get("name", "")
            )
        ]
        return {"day": day.isoformat(), "intakes": eaten, "nutrients": summary}

    @mcp.tool(annotations=ADD)
    async def log_intake(food_id: UUID, amount: float, day: date | None = None) -> dict:
        """Log a catalogue food. amount is in the food's measure (grams, ml or units)."""
        db = await ctx.forge()
        if amount <= 0:
            raise ToolError("amount must be greater than zero")
        await db.one("foods", "id", {"id": eq(food_id), "user_id": eq(db.user_id)}, "Food")
        rows = await db.insert(
            "intakes",
            {
                "user_id": db.user_id,
                "food_id": str(food_id),
                "amount": amount,
                "logged_on": (day or ctx.today()).isoformat(),
            },
        )
        return rows[0]

    @mcp.tool(annotations=ADD)
    async def log_other_food(name: str, nutrients: list[NutrientAmount], day: date | None = None) -> dict:
        """Log a one-off meal by its total nutrients, without adding it to the catalogue."""
        db = await ctx.forge()
        new_id = await db.rpc(
            "log_other_intake",
            {
                "p_name": name,
                "p_logged_on": (day or ctx.today()).isoformat(),
                "p_nutrients": _amounts(nutrients),
            },
        )
        return {"intake_id": new_id}

    @mcp.tool(annotations=CHANGE)
    async def delete_intake(intake_id: UUID) -> str:
        """Remove a logged intake (a linked habit count goes down with it)."""
        db = await ctx.forge()
        if not await db.delete("intakes", {"id": eq(intake_id), "user_id": eq(db.user_id)}):
            raise ToolError("Intake not found")
        return "Intake deleted"

    @mcp.tool(annotations=CHANGE)
    async def set_nutrient_goal(
        nutrient_id: UUID, min_amount: float | None = None, max_amount: float | None = None
    ) -> str:
        """Set the daily goal band for a nutrient. Leave both empty to remove the goal."""
        db = await ctx.forge()
        mine = {"user_id": eq(db.user_id), "nutrient_id": eq(nutrient_id)}
        if min_amount is None and max_amount is None:
            await db.delete("nutrient_goal_milestones", mine)
            await db.delete("nutrient_goals", mine)
            return "Goal removed"
        await db.upsert(
            "nutrient_goals",
            {
                "user_id": db.user_id,
                "nutrient_id": str(nutrient_id),
                "min_amount": min_amount,
                "max_amount": max_amount,
            },
            "user_id,nutrient_id",
        )
        return "Goal saved"
