# Diary

Expo app. HTML notes in workspaces, meant to take over from Notion. Sign-in is the shared Forge screen (`@rn/ui`).

One tab, Notes. Each workspace has one root note, shown on the tab; notes nest under it. A link inside a note to another note is `<a href="diary-note:<note id>">`.

Note bodies are HTML in `public.diary_notes`, owned per account by row level security. On a phone they render in the system web view inside the app (`react-native-webview`); on web, in a sandboxed frame. Scripts in a note never run, in either one.

**Edit** changes a note in place and saves as you type; existing HTML is kept. **HTML** in the editor shows the source. Images and files live in the private `diary-files` bucket and appear in the HTML as `data-diary-file="<path>"`.

## Import from Notion

In Notion (desktop or web): Settings > General > Export all workspace content, format **HTML**. Then, from `react-native/apps/diary` with `.env` pointing at the hosted project:

```bash
pnpm import:notion ~/Downloads/Export-….zip --dry-run            # prints the tree, writes nothing
pnpm import:notion ~/Downloads/Export-….zip --skip "Page title"  # asks for your Diary sign-in
```

A second run adds only new pages, so edits made in Diary survive. `--overwrite` replaces them with Notion's version. Top-level sections of the export become workspaces.

## Run

From `react-native/`:

```bash
pnpm install
cp .env.example apps/diary/.env   # fill Supabase values
pnpm --filter diary start
```

## Before the first over-the-air update

`app.json` has no EAS project yet. Run `pnpm --filter diary update:configure` once (it adds `updates.url` and the project id), then install a Release build.
