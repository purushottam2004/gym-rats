export type ForgeApp = 'echo' | 'threads' | 'assets' | 'diary' | 'forge'

/** Public pages written by scripts/build-privacy-pages.mjs. Forge has no website, so Echo's serves its page. */
export const PRIVACY_URL: Record<ForgeApp, string> = {
  echo: 'https://echo.sakhismritika.space/privacy.html',
  threads: 'https://threads.sakhismritika.space/privacy.html',
  assets: 'https://assets.sakhismritika.space/privacy.html',
  diary: 'https://diary.sakhismritika.space/privacy.html',
  forge: 'https://echo.sakhismritika.space/forge-privacy.html',
}
