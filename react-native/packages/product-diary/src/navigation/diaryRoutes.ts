import { createContext, useContext } from 'react'

export type DiaryRouteTarget =
  | string
  | { pathname: string; params?: Record<string, string> }

export type DiaryRoutes = {
  /** Route prefix when embedded in Forge (`/product/diary`) or empty for standalone. */
  base: string
  home: string
  search: string
  profile: string
  login: string
  resetPassword: string
  note: (id: string, extra?: Record<string, string>) => { pathname: string; params: { id: string } }
  noteIdFromPathname: (pathname: string) => string | null
}

function compose(base: string, segment: string): string {
  if (!segment.startsWith('/')) segment = `/${segment}`
  return base ? `${base}${segment}` : segment
}

export function createDiaryRoutes(base: string): DiaryRoutes {
  const notePrefix = compose(base, '/note/')
  return {
    base,
    home: base || '/',
    search: compose(base, '/search'),
    profile: compose(base, '/profile'),
    login: compose(base, '/login'),
    resetPassword: compose(base, '/reset-password'),
    note: (id, extra) => ({
      pathname: compose(base, '/note/[id]'),
      params: { id, ...extra },
    }),
    noteIdFromPathname: (pathname) => (pathname.startsWith(notePrefix) ? pathname.slice(notePrefix.length) : null),
  }
}

export const standaloneDiaryRoutes = createDiaryRoutes('')
export const embeddedDiaryRoutes = createDiaryRoutes('/product/diary')

export const DiaryRoutesContext = createContext<DiaryRoutes>(standaloneDiaryRoutes)

export function useDiaryRoutes(): DiaryRoutes {
  return useContext(DiaryRoutesContext)
}