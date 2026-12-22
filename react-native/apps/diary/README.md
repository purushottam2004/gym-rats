# Diary

Expo app. HTML notes in workspaces, meant to take over from Notion. Sign-in is the shared Forge screen (`@rn/ui`).

One tab, Notes. Each workspace has one root note, shown on the tab; notes nest under it. A link inside a note to another note is `<a href="diary-note:<note id>">`.

Note bodies are HTML in `public.diary_notes`, owned per account by row level security. On a phone they render in the system web view inside the app (`react-native-webview`); on web, in a sandboxed frame. Scripts are off in both.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/diary/.env   # fill Supabase values
pnpm --filter diary start
```

## Before the first over-the-air update

`app.json` has no EAS project yet. Run `pnpm --filter diary update:configure` once (it adds `updates.url` and the project id), then install a Release build.
