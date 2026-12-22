/**
 * Images and files in a note are stored as `data-diary-file="<storage path>"`.
 * A signed address is added for display and removed again before saving.
 */
const FILE_TAG = /<(img|a|video|audio)\b[^>]*\sdata-diary-file="([^"]*)"[^>]*>/gi

export function filePaths(html: string): string[] {
  return [...new Set([...html.matchAll(FILE_TAG)].map((match) => match[2] ?? ''))].filter(Boolean)
}

function withoutAddress(tag: string): string {
  return tag.replace(/\s(?:src|href)="[^"]*"/gi, '')
}

export function addFileUrls(html: string, urls: Record<string, string>): string {
  return html.replace(FILE_TAG, (tag: string, name: string, path: string) => {
    const url = urls[path]
    if (!url) return tag
    const attribute = name.toLowerCase() === 'a' ? 'href' : 'src'
    const bare = withoutAddress(tag)
    const end = bare.endsWith('/>') ? '/>' : '>'
    return `${bare.slice(0, -end.length)} ${attribute}="${url.replace(/&/g, '&amp;')}"${end}`
  })
}

export function removeFileUrls(html: string): string {
  return html.replace(FILE_TAG, (tag: string) => withoutAddress(tag))
}
