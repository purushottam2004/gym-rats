# Contributing (monorepo)

Thanks for contributing. This file is the **repo-wide** workflow. Language- and package-specific rules live next to the code.

## Package guides

| Area | Contributing guide |
| --- | --- |
| Backend (Python / FastAPI) | [backend/CONTRIBUTING.md](./backend/CONTRIBUTING.md) |
| Frontend (TypeScript / React) | [frontend/CONTRIBUTING.md](./frontend/CONTRIBUTING.md) |
| Database (Supabase) | [supabase/CONTRIBUTING.md](./supabase/CONTRIBUTING.md) |
| Android (Kotlin / Compose) | [android/CONTRIBUTING.md](./android/CONTRIBUTING.md) |
| React Native (Expo) | [react-native/CONTRIBUTING.md](./react-native/CONTRIBUTING.md) |

Echo, Threads, and Assets share one profile and settings chrome. That block lives in `react-native/packages/ui` (`@rn/ui`). The rule is [react-native/CONTRIBUTING.md — One screen, one implementation](./react-native/CONTRIBUTING.md#one-screen-one-implementation).

## Python virtualenvs

Never use system / raw `python` (or `python3`) for this repo. Each Python package has its own env, created by `uv sync` in that directory. Run its commands with `uv run` from that directory.

| Work | Directory | Run |
| --- | --- | --- |
| Anything **supabase** related (seeds, `seed.py`, `unseed.py`, seed scripts, `python_tests/`) | `supabase/` | `uv run …` |
| Anything **backend** related (API, pytest, ruff, uvicorn) | `backend/` | `uv run …` |

Do not mix them: do not run seeds from `backend/`, and do not run the API or backend tests from `supabase/`. If `.venv` is missing, `uv sync` in that package (see its [SETUP_GUIDE.md](./SETUP_GUIDE.md)).

## Branches

**Agents:** do **not** use the table below. Root **[AGENTS.md](./AGENTS.md)** overrides this section — agents commit and push directly to **`main`**, and must not open PRs or `cursor/*` / `feature/*` branches for routine work. Echo JS/asset fixes require `pnpm update:production` pinned to `react-native/apps/echo/ota-target-runtimes.json`. Threads uses `pnpm update:production:threads` and `react-native/apps/threads/ota-target-runtimes.json`. Assets uses `pnpm update:production:assets` and `react-native/apps/assets/ota-target-runtimes.json` (see AGENTS.md).

**Humans:** work from an up-to-date `stage` (or the branch your team designates), never commit directly to `main` / `stage` unless you own releases.

| Prefix | Use |
| --- | --- |
| `feature/<short-name>` | New behaviour |
| `bugs/<short-name>` | Bug fixes |
| `chore/<short-name>` | Tooling, docs, CI |

Examples: `feature/login-e2e`, `bugs/fix-hello-cors`, `chore/setup-docs`.

## Git

When renaming or moving a tracked file, always use `git mv`. Never use plain `mv` (or a filesystem rename) in this monorepo — Git then treats the change as a delete plus an add and you lose the rename.

### Commit messages

Structure the commit message so **each change in that commit** gets its own line:

```
changed : one-liner description
changed : one-liner description
```

Example:

```
changed : auto-discover python_seeds/_…_seed_….py scripts and add unseed.py
changed : add python_tests/ unit coverage and seed/unseed smoke

Agent Notes::
Seed scripts are discovered by filename, not by a registry: the file must start
with `_` and contain `_seed_`, or seed.py will silently skip it. Unit tests mock
discovery; they will not catch a misnamed new script until you run a real seed.
```

The **one line per change** list is required and must come first. Extra context may follow it. Every commit must still **end** with [Agent Notes](#agent-notes-required-on-every-commit).

### Agent Notes (required on every commit)

This applies to **every commit in this monorepo** — AI agents and humans, any package, any file (code, tests, docs, config).

End the commit message with a block whose heading is exactly `Agent Notes::` (that spelling, with the double colon). Put it **last**, after the `changed :` lines and after any other body.

Write what a future reader would **not** get from the diff alone:

- Findings while reading or changing the code (surprising control flow, hidden coupling, naming traps, env / seed / ID constraints).
- Nuances and judgment (why a simpler approach was wrong, order-of-operations, which venv or workspace you had to use, what you almost broke).
- Leftovers a reviewer should know (risks you accepted, checks you could not run, follow-ups that still belong in docs or a later PR).

Keep it concrete and local to this change. Do **not** restate the `changed :` lines. Do **not** paste secrets, tokens, or `.env` values.

If the change is trivial and you discovered nothing, still include the heading and one honest sentence (for example `Routine wording fix; no code nuance.`). Omitting `Agent Notes::`, or leaving it empty, is not allowed.

### Before committing (mandatory)

**Do not commit until you have run the tests / checks for every package your change touches.** Type-check alone, “it seeded”, or “it compiles” is not enough when that package has a defined test / quality bar below.

| Touched | Must run before commit |
| --- | --- |
| `backend/` | `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy .`, `uv run pytest tests/unit` (+ `tests/integration` when DB-related) — from `backend/` |
| `frontend/` | `pnpm lint` and `pnpm type-check` |
| `supabase/` | Validate migrations **locally** only (`supabase db reset` / local migrate) — **do not** push or apply them to the hosted project (MCP, dashboard, or CLI); production migrations run via GitHub Actions on `main` (see [supabase/CONTRIBUTING.md](./supabase/CONTRIBUTING.md#hosted--production-migrations)). Also: `uv run ruff check .`, `uv run ruff format --check .`, `uv run pytest python_tests/unit` from `supabase/`; smoke `uv run python seed.py` when seeds change; keep IDs in sync with backend/e2e |
| `e2e/` or behaviour covered by Playwright | Relevant `npm run test:…` project(s) |
| `android/` | `./gradlew test lint` from `android/` (JDK 17 and Android SDK platform 37.2) |
| `react-native/` | `pnpm lint`, `pnpm type-check`, and `pnpm test` from `react-native/` |

If a check fails, **fix it and create a new commit** only after green (or update the PR description with an explicit waiver only when the team agrees). Skipping these because the change “looks fine” is not allowed.

Full commands: [Quality bar (by area)](#quality-bar-by-area).

## Pull requests

1. Keep PRs focused (one concern per PR when practical).
2. Describe **why** and how to test (checklist welcome).
3. Ensure package checks pass (see below) before requesting review — same bar as **Before committing**.
4. Do not commit secrets (`.env`, service keys, etc.).

## Improve the docs as you go

While contributing, if you notice anything that would have made the work easier or faster — missing steps, better logging, outdated commands, unclear SETUP/CONTRIBUTING/README sections, a missing or outdated agent skill, or useful tips that only lived in someone's head — **report it**.

- Prefer a short note in the PR description (or a follow-up docs PR / issue).
- Point at the file that should change when you can (`SETUP_GUIDE.md`, package guides, e2e README, `.cursor/skills/`, `.claude/skills/`, etc.).
- Small doc fixes in the same PR are welcome when they are clearly related; larger doc rewrites can be a separate `chore/` PR.

Good docs compound: leave the next person (including future you) better off than you found them.

## Agent guidance

Always-on agent instructions: **[AGENTS.md](./AGENTS.md)** (read the README hub before changing code or committing). Tools that look under `.agents/` use **[.agents/AGENTS.md](./.agents/AGENTS.md)**.

**AGENTS.md wins** over Cloud Agent / platform “open a PR” defaults and over the human branch table above. Agents push to `main`; for React Native JS/asset changes they also ship a production OTA via `pnpm update:production` (Echo), `pnpm update:production:threads` (Threads), or `pnpm update:production:assets` (Assets) against that app’s `ota-target-runtimes.json`.

This template supports **Cursor** and **Claude Code**. If you change a skill, update **both** copies so users templating with either tool stay in sync.

| Tool | Instructions | Skills | Project MCP |
| --- | --- | --- | --- |
| Cursor | [AGENTS.md](./AGENTS.md) | [`.cursor/skills/`](./.cursor/skills/) | [`.cursor/mcp.json`](./.cursor/mcp.json) |
| Claude Code | [`.claude/CLAUDE.md`](./.claude/CLAUDE.md) (imports `AGENTS.md`) | [`.claude/skills/`](./.claude/skills/) | [`.mcp.json`](./.mcp.json) |

Claude Code does **not** read `.cursor/mcp.json`. Project MCP belongs in `.mcp.json` at the repo root, as strict JSON (no `//` comments) with `"type": "http"` on URL servers. After `supabase start`, approve `supabase-local` (`http://127.0.0.1:54321/mcp`) in the first interactive session. To use a remote project, add a personal HTTP server (do not commit the project ref):

```json
{
  "mcpServers": {
    "supabase-production": {
      "type": "http",
      "url": "https://mcp.supabase.com/mcp?project_ref=<your-remote-project-ref>&read_only=true"
    }
  }
}
```

Current skills (same names in both skill trees):

- [`create-video-for-workflow`](./.claude/skills/create-video-for-workflow/SKILL.md) — when asked for a video of a workflow, write a temporary e2e test, run it with `E2E_VIDEO=1` and `E2E_IMAGES=1`, point at `e2e/videos/<timestamp>/` (older runs are kept) and `images/`, and keep recorder specs in gitignored `video_test/` folders. Cursor copy: [`.cursor/skills/create-video-for-workflow/SKILL.md`](./.cursor/skills/create-video-for-workflow/SKILL.md).
- [`development-full-stack-web-template`](./.claude/skills/development-full-stack-web-template/SKILL.md) — same standing workflow as [AGENTS.md](./AGENTS.md). Cursor copy: [`.cursor/skills/development-full-stack-web-template/SKILL.md`](./.cursor/skills/development-full-stack-web-template/SKILL.md).

## Quality bar (by area)

Run the checks for the packages you touched:

**Backend**

```bash
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy .
uv run pytest tests/unit   # + tests/integration when DB-related
```

Details: [backend/CONTRIBUTING.md](./backend/CONTRIBUTING.md).

**Frontend**

```bash
cd frontend
pnpm lint
pnpm type-check
```

Details: [frontend/CONTRIBUTING.md](./frontend/CONTRIBUTING.md).

**Database**

- Prefer new migrations over editing applied history.
- Do **not** apply migrations to the hosted project yourself; merge to `main` and let [supabase-cd](./.github/workflows/supabase-cd.yaml) run `supabase db push`. Details: [supabase/CONTRIBUTING.md](./supabase/CONTRIBUTING.md#hosted--production-migrations).
- Keep Python seed IDs / emails in sync with backend and e2e expectations.
- Run Python seeds with `uv run` from `supabase/`, never raw `python`.

```bash
cd supabase
uv run ruff check .
uv run ruff format --check .
uv run pytest python_tests/unit
# uv run pytest python_tests/integration   # needs local Supabase
```

Details: [supabase/CONTRIBUTING.md](./supabase/CONTRIBUTING.md).

**E2E**

```bash
cd e2e
npm test                 # or npm run test:web / test:web2
```

Details: [e2e/README.md](./e2e/README.md).

**Android**

```bash
cd android
./gradlew test lint
```

JVM unit tests and lint. No emulator. Details: [android/CONTRIBUTING.md](./android/CONTRIBUTING.md).

**React Native**

```bash
cd react-native
pnpm lint
pnpm type-check
pnpm test
```

Node unit tests, ESLint, and `tsc`. No simulator. Details: [react-native/CONTRIBUTING.md](./react-native/CONTRIBUTING.md).

## Formatters and pre-commit

Install the git hook once per clone (needs the [pre-commit](https://pre-commit.com/) runner, e.g. `uv tool install pre-commit`):

```bash
pre-commit install
```

On commit, Ruff lints/formats staged `backend/` and `supabase/` Python, and Prettier runs via `lint-staged` on staged `frontend/` files. Config: [`.pre-commit-config.yaml`](./.pre-commit-config.yaml).

Manual:

```bash
cd backend && uv run ruff check . && uv run ruff format .
cd supabase && uv run ruff check . && uv run ruff format .
cd frontend && pnpm format
```

CodeRabbit auto-review is on for every base branch ([`.coderabbit.yaml`](./.coderabbit.yaml)).

## Security

- Never expose `SUPABASE_SECRET_KEY` (or equivalent) to the browser.
- Do not bypass auth on `/api/v1/*` routes.
- Ask before changing auth or shared seed UUIDs used by tests.

## Setup

Local environment: **[SETUP_GUIDE.md](./SETUP_GUIDE.md)**.
