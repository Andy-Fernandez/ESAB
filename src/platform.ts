type InstallPrompt = Event & { prompt(): Promise<unknown>; userChoice: Promise<unknown> }
const installUpdates = new EventTarget()
let installEvent: InstallPrompt | undefined

function setInstallEvent(prompt?: InstallPrompt) {
  installEvent = prompt
  installUpdates.dispatchEvent(new Event('change'))
}

window.addEventListener('beforeinstallprompt', (event) => {
  // Chrome también puede sugerir la instalación por su cuenta en Android.
  const prompt = event as InstallPrompt
  setInstallEvent(prompt)
  const clearPrompt = () => {
    if (installEvent === prompt) setInstallEvent()
  }
  void prompt.userChoice.then(clearPrompt, clearPrompt)
})
window.addEventListener('appinstalled', () => setInstallEvent())

export const installed = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true
export const canInstall = () => installEvent !== undefined

export function subscribeToInstall(listener: () => void) {
  installUpdates.addEventListener('change', listener)
  return () => installUpdates.removeEventListener('change', listener)
}

export async function install() {
  const prompt = installEvent
  if (!prompt) return false
  setInstallEvent()
  await prompt.prompt()
  return true
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    window.dispatchEvent(new Event('offline-unavailable'))
  })
}

export function download(file: File) {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(file)
  anchor.href = url
  anchor.download = file.name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function asFile(blob: Blob, name: string) {
  const clean = name.replace(/[\\/<>:*?"|\u0000-\u001f]/g, '-')
  return new File([blob], clean, {
    type:
      blob.type ||
      (name.endsWith('.pdf')
        ? 'application/pdf'
        : name.endsWith('.csv')
          ? 'text/csv'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  })
}

function expired(response: Response) {
  const age = Date.now() - Number(response.headers.get('x-created'))
  return !Number.isFinite(age) || age < 0 || age >= 60 * 60 * 1000
}

// Una navegación interrumpida puede dejar un archivo sin recoger. Limpiarlo
// también al abrir la app, aunque no se comparta otro documento.
async function receiveShare(token: string | null) {
  const root = new URL('./', location.href).href
  const name = 'esab-inbox:' + root
  if (!window.caches || !(await caches.has(name))) return
  const cache = await caches.open(name)
  for (const key of await cache.keys()) {
    const response = await cache.match(key)
    if (response && expired(response)) await cache.delete(key)
  }
  if (!token || !/^[0-9a-f-]{36}$/.test(token)) return
  const key = root + 'archivo/' + token
  const response = await cache.match(key)
  if (!response || !(await cache.delete(key)) || expired(response)) return
  return asFile(await response.blob(), decodeURIComponent(response.headers.get('x-file') || 'orden.xlsx'))
}

export function receiveFiles(pick: (file: File) => void, fail: () => void) {
  let current = 0
  const token = new URLSearchParams(location.search).get('recibir')
  if (token) history.replaceState(null, '', location.pathname)
  void receiveShare(token)
    .then((file) => {
      if (token && !current) file ? pick(file) : fail()
    })
    .catch(() => {
      if (token && !current) fail()
    })

  const target = window as Window & {
    launchQueue?: { setConsumer(cb: (params: { files: FileSystemFileHandle[] }) => void): void }
  }
  target.launchQueue?.setConsumer(({ files }) => {
    if (!files.length) return
    const request = ++current
    if (files.length > 1) return fail()
    void files[0].getFile().then(
      (file) => {
        if (request === current) pick(file)
      },
      () => {
        if (request === current) fail()
      },
    )
  })
}
