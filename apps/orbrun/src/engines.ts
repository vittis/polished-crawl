import { EngineStore, profileDatabases, type EngineVariant } from '@orbrun/offline'
import { ENGINE_BASE, offlineRuns } from './servers'

let busy: () => boolean = () => false
let atRest: () => boolean = () => false
/** the service worker is registered here, so there is a version to look for */
let kept = false
/** A newer shell is ready to load when the player reaches the home screen. */
let arrived = false
let nextLook = 0
let looking: Promise<void> | undefined
let retryLook: ReturnType<typeof setTimeout> | undefined
/** How often to check while the player leaves the app open. */
const LOOK_MS = 5 * 60_000
const RETRY_MS = 15_000
const REPLY_MS = 5000
/** Time allowed for background installation or a shell readiness reply. */
const SETTLE_MS = 30_000
/** the look for a new version of the app at load, and its install if there is one */
let settled: Promise<void> = Promise.resolve()
let checkingShell: Promise<boolean> | undefined

/** The offline engine builds kept on this device, and their updates (@orbrun/offline EngineStore). */
export const engines = new EngineStore({
  // no page to be relative to under node (the session tests), where nothing is kept anyway
  base: new URL(ENGINE_BASE + '/', typeof location === 'undefined' ? 'http://localhost/' : location.href).href,
  caches: typeof caches === 'undefined' ? undefined : caches,
  storage: () => localStorage,
  locks: () => navigator.locks,
  checkSaveStorage,
  profileDirs: profileDatabases,
  shellReady: () => checkingShell ??= checkShell().finally(() => { checkingShell = undefined }),
  variant: detectVariant,
})

/** A browser can expose IndexedDB yet reject writes in this browsing context. */
function checkSaveStorage(): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Allow browser storage or free space on this device, then retry.'))
    const open = indexedDB.open('orbrun.offline.storage', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('checks')
    open.onerror = fail
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('checks', 'readwrite')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); fail() }
      tx.objectStore('checks').put(true, 'writable')
    }
  })
}

let variant: Promise<EngineVariant> | undefined
function detectVariant(): Promise<EngineVariant> {
  return variant ??= new Promise<EngineVariant>((resolve, reject) => {
    const worker = new Worker(new URL('./engine-capability.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = e => { worker.terminate(); resolve(e.data) }
    worker.onerror = () => { worker.terminate(); reject(new Error('This browser could not start the offline worker.')) }
  }).catch(error => { variant = undefined; throw error })
}

/**
 * Keep Polished Crawl and the offline engine on this device: the service worker that
 * keeps the app, so it opens with no connection, and answers the engine's
 * requests from what is kept (public/sw.js), and what counts as a game under
 * way, which downloads wait for. Only where the engine runs: elsewhere the
 * app is no use offline.
 *
 * A cached or resumed page can switch to a newer deploy when it is visible
 * and the player is resting on the home screen (`resting`).
 */
export function keepEngines(gameUnderWay: () => boolean, resting: () => boolean) {
  busy = gameUnderWay
  atRest = resting
  if (!offlineRuns() || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  let controlled = !!sw.controller
  const look = checkForAppUpdate(sw.register('/sw.js'), controlled)
  settled = Promise.race([look, new Promise<void>((done) => setTimeout(done, SETTLE_MS))])
  kept = true
  // a first install takes over a page that already runs its version: nothing new to switch to
  sw.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true
      return
    }
    if (!looking) updateApp(true)
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateApp(true) })
  window.addEventListener('pageshow', (event) => { if (event.persisted) updateApp(true) })
  window.addEventListener('online', () => updateApp(true))
}

function checkForAppUpdate(registration: Promise<ServiceWorkerRegistration | undefined>, controlled = true, retry = true) {
  const sw = navigator.serviceWorker
  clearTimeout(retryLook)
  nextLook = Date.now() + LOOK_MS
  looking = registration.then(async (r) => {
    if (!r) return
    if (controlled && navigator.onLine !== false) await r.update()
    await installed(r.installing ?? r.waiting ?? r.active)
    let checked: ServiceWorker | null | undefined
    while (controlled && !document.hidden && navigator.onLine !== false && checked !== sw.controller) {
      checked = sw.controller
      await confirmAppUpdate(checked)
    }
  }).catch(() => {
    // Android can report a connection before the first request succeeds. Give a failed check one early retry.
    nextLook = Date.now() + RETRY_MS
    if (retry && !document.hidden && navigator.onLine !== false) {
      retryLook = setTimeout(() => updateApp(true, false), RETRY_MS)
    }
  }).finally(() => { looking = undefined })
  return looking
}

async function confirmAppUpdate(controller: ServiceWorker | null) {
  const sw = navigator.serviceWorker
  const openEntry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src
  if (!openEntry || await askWorker(controller, 'keeps', REPLY_MS, openEntry) !== false || sw.controller !== controller) return

  // A cached launch can be behind an already active worker. A network launch can also be ahead of it.
  // Compare with the deployed page before reloading either one.
  const page = await fetch('/', { cache: 'no-store', signal: AbortSignal.timeout(REPLY_MS) })
  if (!page.ok) throw new Error('App update unavailable')
  const html = new DOMParser().parseFromString(await page.text(), 'text/html')
  const entry = html.querySelector('script[type="module"][src]')?.getAttribute('src')
  if (!entry) return
  const deployedEntry = new URL(entry, location.origin).href
  if (openEntry === deployedEntry || await askWorker(controller, 'keeps', REPLY_MS, deployedEntry) !== true || sw.controller !== controller) return
  // A reload must also succeed if connectivity drops again between the check and navigation.
  const ready = await askWorker(controller, 'ready', SETTLE_MS, deployedEntry)
  if (sw.controller !== controller) return
  if (!ready) throw new Error('App update shell unavailable')
  arrived = true
  updateApp()
}

async function checkShell(): Promise<boolean> {
  const sw = navigator.serviceWorker
  if (!sw.controller) await appSettled()
  const controller = sw.controller
  const ready = await askWorker(controller, 'ready', SETTLE_MS)
  if (ready && sw.controller === controller) return true
  // A network-loaded page can be ahead of the worker that currently controls it.
  if (sw.controller === controller) await appSettled()
  const next = sw.controller
  return next !== controller && await askWorker(next, 'ready', SETTLE_MS) === true && sw.controller === next
}

function askWorker(worker: ServiceWorker | null, type: 'ready' | 'keeps', timeout: number, src = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src): Promise<boolean | undefined> {
  if (!worker || !src) return Promise.resolve(undefined)
  return new Promise((done) => {
    const sw = navigator.serviceWorker
    const ch = new MessageChannel()
    const switched = () => { if (sw.controller !== worker) finish() }
    const finish = (answer?: boolean) => {
      clearTimeout(timer)
      sw.removeEventListener('controllerchange', switched)
      ch.port1.close()
      done(answer)
    }
    const timer = setTimeout(finish, timeout)
    sw.addEventListener('controllerchange', switched)
    ch.port1.onmessage = (e) => finish(typeof e.data === 'boolean' ? e.data : undefined)
    try { worker.postMessage({ type, url: src }, [ch.port2]) }
    catch { ch.port2.close(); finish() }
  })
}

/** Wait until the worker activates, is passed over, or exceeds the installation budget. */
function installed(w: ServiceWorker | null): Promise<void> {
  return new Promise((done) => {
    if (!w) return done()
    const finish = () => {
      clearTimeout(timer)
      w.removeEventListener('statechange', look)
      done()
    }
    const look = () => { if (w.state === 'activated' || w.state === 'redundant') finish() }
    const timer = setTimeout(finish, SETTLE_MS)
    w.addEventListener('statechange', look)
    look()
  })
}

/**
 * Resolves once the look for a new version of the app made at load is done,
 * and the version it found installed. Cached play can use the current
 * controller immediately, while background prefetch and first-time setup wait.
 */
export function appSettled(): Promise<void> {
  return settled
}

/**
 * On the home screen: switch to a version that arrived while the player was
 * busy, or ask whether there is one (no more than every few minutes), so a
 * page left open finds a deploy too.
 */
export function updateApp(force = false, retry = true) {
  if (!kept || document.hidden || navigator.onLine === false) return
  if (arrived) {
    if (atRest() && !busy()) {
      arrived = false
      location.reload()
    }
    return
  }
  if (looking || (!force && Date.now() < nextLook)) return
  void checkForAppUpdate(navigator.serviceWorker.getRegistration(), true, retry)
}

/**
 * Ask the browser to keep this device's games when it runs short of space:
 * the saves and the engine are otherwise the first things it clears. Chrome
 * answers without asking the player.
 */
export function keepSaves() {
  if (typeof navigator === 'undefined') return
  navigator.storage?.persist?.().catch(() => {})
}
