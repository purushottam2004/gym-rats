# Diary

Expo app. HTML notes in workspaces, meant to take over from Notion. Sign-in is the shared Forge screen (`@rn/ui`).

Implementation lives in [`@rn/product-diary`](../../packages/product-diary). This directory keeps EAS config, env, and thin `src/app/*` route stubs. The same package mounts inside **Forge** at `/product/diary`.

One tab, Notes. Each workspace has one root note, shown on the tab; notes nest under it. A link inside a note to another note is `<a href="diary-note:<note id>">`.

Note bodies are HTML in `public.diary_notes`, owned per account by row level security. A note is always editable: title, body and the notes inside it are one scrolling page, in the system web view on a phone (`react-native-webview`) and in a sandboxed frame on web. Only the editor's own script runs there; scripts in a note never do.

Changes save as you type. A save lands only if the note has not changed elsewhere since it was read; otherwise the screen offers **Load latest**. **•••** moves, reorders, deletes, renames a workspace and opens the HTML source. **+** adds a note inside the current one. **Search** matches titles and visible text (`diary_search`). On a browser window 900px or wider the page tree sits on the left.

Images and files live in the private `diary-files` bucket and appear in the HTML as `data-diary-file="<path>"`. Adding an image uses `expo-image-picker`, so an iPhone needs a new Release build once.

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
