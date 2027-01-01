// Lets the website open without internet. Saves the app's own files and the
// lift pictures; data is handled by the app (see src/lib/offlineSets.ts).
const CACHE = 'echo-offline-v1'
const SHELL = '/'
const BUILD_FILE = /\/(?:_expo\/static|assets)\/[A-Za-z0-9_\-./@+]+\.(?:js|css|png|jpg|jpeg|webp|gif|ttf|otf|woff2?)/g

function isAppFile(url) {
  return url.origin === self.location.origin && /^\/(_expo|assets)\/|^\/favicon/.test(url.pathname)
}

function isLiftPicture(url) {
  return url.pathname.includes('/storage/v1/object/public/lift-images/')
}

async function save(cache, request) {
  if (await cache.match(request)) return
  const response = await fetch(request)
  if (response.ok || response.type === 'opaque') await cache.put(request, response)
}

/** Saves every script of this build, and the images they refer to. */
async function saveBuild(cache, html) {
  const queue = [...new Set(html.match(BUILD_FILE) ?? [])]
  const seen = new Set(queue)
  while (queue.length > 0) {
    const path = queue.shift()
    try {
      await save(cache, path)
      if (!path.endsWith('.js')) continue
      const text = await (await cache.match(path)).text()
      for (const next of text.match(BUILD_FILE) ?? []) {
        if (!seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    } catch {
      // One missing file must not stop the rest.
    }
  }
}

async function refreshShell(response) {
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  const before = await cache.match(SHELL)
  if (before && (await before.text()) === html) return
  await saveBuild(cache, html)
  // Last, so the saved page never points at files that are not saved yet.
  await cache.put(SHELL, response)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch(SHELL, { cache: 'no-store' })
      .then((response) => (response.ok ? refreshShell(response) : undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  // Pages: newest from the network, the saved one when there is no connection.
  // The privacy pages are plain files, not the app, so they are left alone.
  if (request.mode === 'navigate' && url.origin === self.location.origin && !url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) event.waitUntil(refreshShell(response.clone()).catch(() => {}))
          return response
        })
        .catch(async () => (await caches.match(SHELL)) ?? Response.error()),
    )
    return
  }

  // Build files have hashed names and pictures have unique ones: saved copy first.
  if (isAppFile(url) || isLiftPicture(url)) {
    event.respondWith(
      caches.match(request, { ignoreVary: true }).then(async (saved) => {
        if (saved) return saved
        const response = await fetch(request)
        if (response.ok || response.type === 'opaque') {
          const copy = response.clone()
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)))
        }
        return response
      }),
    )
  }
})
