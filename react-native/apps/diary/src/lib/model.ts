export type Workspace = { id: string; name: string }

export type NoteLink = { id: string; title: string }

export type Note = {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
  html: string
}

/** Child notes that the body does not already link to; those are listed under it. */
export function unlinkedChildren(html: string, children: NoteLink[]): NoteLink[] {
  return children.filter((child) => !html.includes(`${NOTE_LINK_PREFIX}${child.id}`))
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
  return page(body, colors, '', 'input{pointer-events:none}', '')
}

/**
 * The same page with the body editable. Only the editor's own script, marked
 * with `nonce`, may run; anything inside the note stays blocked.
 */
export function editorDocument(body: string, colors: PageColors, script: string, nonce: string): string {
  const head = script ? `<script nonce="${nonce}">${script}</script>` : ''
  const policy = script ? `; script-src 'nonce-${nonce}'` : ''
  return page(body, colors, head, 'body{min-height:90vh;outline:0}', policy, ' contenteditable="true"')
}

function page(
  body: string,
  colors: PageColors,
  head: string,
  extraStyle: string,
  policy: string,
  bodyAttributes = '',
): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; media-src https: http: data:; style-src 'unsafe-inline'; font-src data:${policy}">
${head}<style>
body{margin:0;padding:16px;background:${colors.page};color:${colors.ink};font:16px/1.55 -apple-system,system-ui,sans-serif;overflow-wrap:break-word}
a{color:inherit}
img,video{max-width:100%;height:auto}
table{border-collapse:collapse;display:block;overflow-x:auto}
td,th{border:1px solid ${colors.line};padding:6px 10px;text-align:left}
pre{background:${colors.card};border:1px solid ${colors.line};border-radius:8px;padding:12px;overflow-x:auto}
blockquote{margin-left:0;padding-left:12px;border-left:3px solid ${colors.line};color:${colors.muted}}
hr{border:0;border-top:1px solid ${colors.line}}
figure{margin:12px 0}
.callout{display:flex;gap:8px;background:${colors.card};border:1px solid ${colors.line};border-radius:8px;padding:12px}
.column-list{display:flex;gap:16px;flex-wrap:wrap}
.column-list>div{flex:1;min-width:220px}
.to-do-list{padding-left:0;list-style:none}
.to-do-children-checked{text-decoration:line-through;color:${colors.muted}}
.icon{margin-right:6px}
.page-header-icon,.collection-title .icon{display:none}
${extraStyle}
</style></head><body${bodyAttributes}>${body}</body></html>`
}
