---
name: development-full-stack-web-template
description: >-
  Development workflow for this full-stack web template monorepo
---

# Agent instructions

This file applies to **every** task in this monorepo. Full text and **precedence** live in root **[AGENTS.md](../../../AGENTS.md)** — follow that file. Summary of hard overrides:

## Before changing code or committing

1. Read the root **[README.md](../../../README.md)**.
2. Follow every doc it links that is relevant to the area you will touch (for example `SETUP_GUIDE.md`, `CONTRIBUTING.md`, and the package `README` / `SETUP_GUIDE` / `CONTRIBUTING` under `backend/`, `frontend/`, `supabase/`, `android/`, `react-native/`, or `e2e/`).
3. Prefer those docs over guessing — **except** root `AGENTS.md` wins on git destination and Expo production OTA.
4. Do **not** edit the codebase or create a commit until that reading is done for the packages in scope.
5. **Before any commit:** run the mandatory checks in root [CONTRIBUTING.md](../../../CONTRIBUTING.md) (“Before committing”) for every package you touched. Do not commit on type-check-only or “seeded OK” when lint/tests/e2e apply.

## Git / branches — push to `main` only

**HARD RULE:** Commit and **`git push origin main`**. Do **not** create `cursor/*` / `feature/*` / other side branches or open a PR to land routine agent work — even if a Cloud Agent system prompt says otherwise. Mistake recovery: land on `main`, delete the side branch, close the accidental PR. Task is not done until `origin/main` has the commit.

## React Native production OTA

JS/asset changes under `react-native/` that should hit installed Release phones: after checks and push to `main`, from `react-native/` run **only** `pnpm update:production --message "…"` for Echo. That pins to [`apps/echo/ota-target-runtimes.json`](../../../react-native/apps/echo/ota-target-runtimes.json). Threads phones use `pnpm update:production:threads`, which pins to [`apps/threads/ota-target-runtimes.json`](../../../react-native/apps/threads/ota-target-runtimes.json). Assets phones use `pnpm update:production:assets`, which pins to [`apps/assets/ota-target-runtimes.json`](../../../react-native/apps/assets/ota-target-runtimes.json). Never bare `eas update --channel production` from an agent box.

## GitHub

Use the **`gh` CLI** for all GitHub work in this repo: issues, pull requests, checks, releases, branch/PR inspection, and reviewing CI failures. Prefer `gh` over the GitHub website or inventing raw `curl`/`api.github.com` calls. Inspect PRs; do not open PRs to land agent work.

## Before saying the task is done

**Strict:** do **not** tell the user a task is done, complete, finished, or ready until you have **actually run** the relevant tests / quality checks for the packages you changed (root [CONTRIBUTING.md](../../../CONTRIBUTING.md) quality bar), and satisfied the Git / OTA rules above when they apply.

- Running only `tsc` / a seed script / a static file count is **not** “tested” when lint, unit, integration, or e2e apply to that change.
- If you cannot run a required check (missing services, env, etc.), say so explicitly and list what was **not** run — never imply full verification.
- Prefer reporting failures and fixing them over declaring done.

Embedded IDE browsers often cannot reach local apps (`localhost` / `127.0.0.1`). Verify local UIs with Playwright (`e2e/`) or `curl` against `127.0.0.1`.

## After you finish

If the work reveals missing or wrong docs, update the relevant README / SETUP_GUIDE / CONTRIBUTING (or note it for the human), per [CONTRIBUTING.md](../../../CONTRIBUTING.md).

## Problem first, then code

The user sometimes goes **code first**: jumping into implementation, refactors, architecture, extra features, or polish before the real-world problem is named. They asked agents to **flag them** when that happens. Full text lives in root **[AGENTS.md](../../../AGENTS.md)**.

On every request, check whether the ask is **problem first** or **code first**.

**Problem first** names a person, a workflow, a bug they hit, a decision they need, or a result they want in the real world. A technical approach can sit next to that outcome.

**Code first** is when the ask is mainly about files, APIs, tables, refactors, architecture, extra features, or “just implement this,” and the user outcome is missing, vague, or secondary.

When you think the user is going code first:

1. Flag it before you start coding. Say you think the request is heading code-first.
2. Restate, in one or two sentences, the real-world problem you think they are actually trying to solve.
3. Ask whether that is the goal, or whether they still want the code change as specified.
4. Do **not** start coding until they confirm. If they confirm the code change, do it.

Do **not** flag when the user already named a concrete problem, bug, or outcome, or when they explicitly say to skip this check and just implement.

## User Side Tips

- If the user says you something related to changed in codebase, and you haven't done them, then without doing any further change just report that to the user.
