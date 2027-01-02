# Forge MCP server

Lets an AI agent work with your Forge data: Threads (with roles, log, deadlines and calendar),
habits, books, lifts, diet and Diary. It only ever acts as the signed-in user, with that user's
own Supabase token, so row level security applies. It also filters every read to your own rows,
because Forge lets group friends see some of each other's.

Python 3.11+, built on the official [`mcp`](https://py.sdk.modelcontextprotocol.io/) SDK.

## Connect it to Claude (web hosting)

Claude connects to a remote MCP server over HTTPS and signs you in with OAuth. Supabase Auth
issues the tokens; this server only serves the sign-in page and the tools.

1. **Host it.** On Vercel, import this repository with **Root Directory** `mcp-server` and set
   `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (the same public values the apps use). Set
   `FORGE_PUBLIC_URL` if you give it a custom domain.
2. **Supabase dashboard → Authentication → URL Configuration.** Add the current *Site URL* to
   *Redirect URLs* (so password-reset links keep working), then set *Site URL* to the server's
   address, for example `https://forge-mcp.example.com`.
3. **Supabase dashboard → Authentication → OAuth Server.** Turn it on, set *Authorization Path*
   to `/oauth/consent`, and turn on *Dynamic Client Registration*.
4. **Claude → Settings → Connectors → Add custom connector.** URL: `https://<server>/mcp`.
   Sign in with your Forge account on the page that opens, then press **Allow**.

Dynamic registration lets any app ask for access, but it gets nothing until you sign in and
allow it. The sign-in page only sends access to the hosts in `FORGE_ALLOWED_REDIRECT_HOSTS`
(default `claude.ai,claude.com,localhost,127.0.0.1`).

## Use it on your own machine (Claude Code, Claude Desktop)

No dashboard changes needed.

```bash
cd mcp-server
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env              # fill in the two Supabase values
.venv/bin/python -m forge_mcp login   # type your password here, not to the agent
claude mcp add forge -- "$PWD/.venv/bin/python" "$PWD/run_stdio.py"
```

`login` keeps a refresh token in `~/.config/forge-mcp/session.json` (readable only by you).
`python -m forge_mcp logout` removes it.

## Settings

| Variable | Meaning |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key. A secret key is refused |
| `FORGE_PUBLIC_URL` | Web only: the address the server is reached at |
| `FORGE_TIMEZONE` | What "today" means. Default `Asia/Kolkata` |
| `FORGE_ALLOWED_REDIRECT_HOSTS` | Web only: apps the sign-in page may send access to |

## Limits

- Changes made here reach phone reminders when the app is next opened. For habit reminders that
  means Echo's Habits tab.
- Habit sharing, role photos, Diary images, books shared to groups and nutrient
  reminder times are managed in the apps.
- The lift catalogue is shared by all users, so `create_lift` is visible to everyone.

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/pytest && .venv/bin/ruff check . && .venv/bin/ruff format --check .
```

The tests run against an in-memory stand-in for Supabase that checks table, column and function
names against `tests/schema.json`. Update that file when a migration changes them.
