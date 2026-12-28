export type Workspace = { id: string; name: string }

export type NoteLink = { id: string; title: string }

export type Note = {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
  html: string
  updatedAt: string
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

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function noteLinkHtml(note: NoteLink): string {
  return `<a href="${NOTE_LINK_PREFIX}${note.id}">${escapeHtml(note.title || 'Untitled')}</a>&nbsp;`
}

export function imageHtml(path: string, url: string): string {
  return `<img data-diary-file="${escapeHtml(path)}" src="${escapeHtml(url)}">`
}

export type PageColors = { page: string; ink: string; muted: string; line: string; card: string }

export type EditorPage = {
  title: string
  body: string
  subpages: NoteLink[]
  canRename: boolean
  focusTitle: boolean
}

/**
 * One scrolling page: title, editable body, then the notes inside. Only the
 * editor's own script, marked with `nonce`, may run; anything inside the note
 * stays blocked by the policy.
 */
export function editorDocument(
  content: EditorPage,
  colors: PageColors,
  script: string,
  nonce: string,
): string {
  // "<" is escaped so that note text can never close the script tag.
  const data = JSON.stringify(content).replace(/</g, '\\u003c')
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; media-src https: http: data:; style-src 'unsafe-inline'; font-src data:; script-src 'nonce-${nonce}'">
<script nonce="${nonce}">var DIARY=${data};${script}</script>
<style>
body{margin:0 auto;max-width:820px;padding:8px 16px 96px;background:${colors.page};color:${colors.ink};font:16px/1.55 -apple-system,system-ui,sans-serif;overflow-wrap:break-word}
a{color:inherit;cursor:pointer}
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
#diary-title{margin:4px 0 8px;font-size:26px;line-height:1.3;outline:0}
#diary-title:empty::before{content:'Untitled';color:${colors.muted}}
#diary-body{min-height:160px;outline:0}
#diary-subpages a{display:block;padding:12px 0;border-bottom:1px solid ${colors.line};text-decoration:none}
#diary-subpages:not(:empty){margin-top:24px;border-top:1px solid ${colors.line}}
</style></head><body><h1 id="diary-title"${content.canRename ? ' contenteditable="true"' : ''}></h1><div id="diary-body" contenteditable="true"></div><nav id="diary-subpages"></nav></body></html>`
}
