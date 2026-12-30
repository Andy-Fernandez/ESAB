const root = self.registration.scope
const prefix = 'esab-app:' + root + ':'
const version = prefix + '__VERSION__'
const assets = __FILES__.map((path) => new URL(path, root).href)
const inbox = 'esab-inbox:' + root
const maxAge = 60 * 60 * 1000

self.addEventListener('install', (e) => {
  if (!self.caches) return
  e.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })))),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      if (self.caches) {
        for (const name of await caches.keys()) {
          if (name.startsWith(prefix) && name !== version) await caches.delete(name)
        }
      }
      await self.clients.claim()
    })(),
  )
})

// El POST del menú Compartir se consume únicamente en el dispositivo.
async function receive(request) {
  try {
    const data = await request.formData()
    const files = data.getAll('orden')
    const file = files[0]
    if (
      files.length !== 1 ||
      !(file instanceof File) ||
      !file.size ||
      file.size > 2097152 ||
      !/\.(csv|xlsx)$/i.test(file.name)
    ) {
      throw new Error('Archivo inválido')
    }
    const token = crypto.randomUUID()
    const cache = await caches.open(inbox)
    const key = root + 'archivo/' + token
    for (const item of await cache.keys()) {
      const row = await cache.match(item)
      if (!row) continue
      const age = Date.now() - Number(row.headers.get('x-created'))
      if (!Number.isFinite(age) || age < 0 || age >= maxAge) await cache.delete(item)
    }
    await cache.put(
      key,
      new Response(file, {
        headers: { 'x-file': encodeURIComponent(file.name), 'x-created': String(Date.now()) },
      }),
    )
    return Response.redirect(root + '?recibir=' + token, 303)
  } catch {
    return Response.redirect(root + '?recibir=error', 303)
  }
}

self.addEventListener('fetch', (e) => {
  const request = e.request
  if (request.method === 'POST' && request.url === root + 'recibir') {
    e.respondWith(receive(request))
    return
  }
  if (request.method !== 'GET' || !request.url.startsWith(root)) return
  const url = new URL(request.url)
  const path = url.origin + url.pathname
  const key = path === root ? root + 'index.html' : path
  if (self.caches && assets.includes(key)) {
    e.respondWith(caches.open(version).then(async (cache) => (await cache.match(key)) || fetch(request)))
  }
})
