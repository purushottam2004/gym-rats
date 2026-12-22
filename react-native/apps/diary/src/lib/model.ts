export type Workspace = { id: string; name: string }

export type NoteLink = { id: string; title: string }

export type Note = {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
  html: string
}

/** Links between notes inside note HTML look like `<a href="diary-note:<id>">`. */
export const NOTE_LINK_PREFIX = 'diary-note:'

export function noteIdFromHref(href: string): string | null {
  if (!href.startsWith(NOTE_LINK_PREFIX)) return null
  const id = href.slice(NOTE_LINK_PREFIX.length)
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null
}

export function isWebLink(href: string): boolean {
  return /^(https?:|mailto:)/i.test(href)
}

export type PageColors = { page: string; ink: string; muted: string; line: string; card: string }

/**
 * Wraps a note body in a page. Scripts are off in the viewer, and the policy
 * below also stops a note from loading scripts, frames or plugins.
 */
export function noteDocument(body: string, colors: PageColors): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; media-src https: data:; style-src 'unsafe-inline'; font-src data:">
<style>
body{margin:0;padding:16px;background:${colors.page};color:${colors.ink};font:16px/1.55 -apple-system,system-ui,sans-serif;overflow-wrap:break-word}
a{color:inherit}
img,video{max-width:100%;height:auto}
table{border-collapse:collapse;display:block;overflow-x:auto}
td,th{border:1px solid ${colors.line};padding:6px 10px;text-align:left}
pre{background:${colors.card};border:1px solid ${colors.line};border-radius:8px;padding:12px;overflow-x:auto}
blockquote{margin-left:0;padding-left:12px;border-left:3px solid ${colors.line};color:${colors.muted}}
hr{border:0;border-top:1px solid ${colors.line}}
</style></head><body>${body}</body></html>`
}
