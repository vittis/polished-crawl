import type { OfflineChannel } from './server.js'
import { CHARACTER_BUILD, forgetSaveNotes } from './saves.js'
import { forgetRc } from './rc.js'

/** A channel's engine.json (engine/build.sh, engine/pointer.mjs): the build it points at. */
export type EngineVariant = 'jspi' | 'asyncify'

export interface EngineInfo {
  recipe?: string
  variants?: EngineVariant[]
  variant?: EngineVariant
  channel: string
  commit: string
  /** The directory its files sit under, `builds/<build>/`: the commit and the recipe (engine/recipe.mjs), so a rebuild with new patches is a new build. Older pointers have none, and sit under the commit. */
  build?: string
  /** crawl's own version string, `git describe`: `0.34.1-4-g0e95e087e2`, `0.35-a0-1079-ga0251cc2b5`. */
  version: string
  stamp: string
  gamedata: string
  /** Every file a device keeps to play the build, relative to the engine base, with its size in bytes. */
  files: [path: string, size: number, sha256?: string][]
}

/** The directory a build's files sit under, `builds/<build>/`. */
export function buildOf(info: Pick<EngineInfo, 'commit' | 'build'>): string {
  return info.build ?? info.commit
}

/** The release a build belongs to, `0.34`; null for trunk, or a version that names none. */
export function releaseOf(info: Pick<EngineInfo, 'channel' | 'version'>): string | null {
  return info.channel === 'trunk' ? null : (/^(\d+\.\d+)/.exec(info.version)?.[1] ?? null)
}

/**
 * What a build is played as on this device: `trunk`, or its release. Trunk
 * updates in place; a new release is a slot of its own beside the last one,
 * since crawl carries a save forward into a new release and never back.
 */
export function slotOf(info: Pick<EngineInfo, 'channel' | 'version'>): string {
  return releaseOf(info) ?? info.channel
}

/** Where a slot's saves are (engine/wasm/pre.js mounts it): the default profile's, and the stem of every other's. */
function slotSaveDir(slot: string): string {
  return `/crawl-${slot}`
}

/**
 * The lobby entry for a build. The label carries the version the client
 * sorts game rows by (webtiles `gameLinkRows`): `trunk` for trunk, the
 * release's major.minor for anything else.
 */
export function channelOf(info: EngineInfo): OfflineChannel {
  const slot = slotOf(info)
  const release = releaseOf(info)
  return {
    id: `offline-${slot}`,
    label: release ? `DCSS ${release}` : 'DCSS trunk',
    commit: info.commit,
    build: buildOf(info),
    variant: info.variant,
    gamedata: info.gamedata,
    saveDir: slotSaveDir(slot),
  }
}

/** The profile that keeps its saves in the slot's own directory: the one a server given no name plays as, and a new device's own player. */
export const DEFAULT_PROFILE = 'Player'

/**
 * Where a profile keeps its saves for a slot: a directory of its own, so
 * one profile's saved characters, high scores and morgues never show in
 * another's. IDBFS names its IndexedDB database after the directory, so
 * each is a database of its own too (deleteProfileSaves). Names match in any
 * case, as accounts do.
 */
export function profileSaveDir(slotDir: string, profile: string): string {
  const p = profile.toLowerCase()
  return p === DEFAULT_PROFILE.toLowerCase() ? slotDir : `${slotDir}~${p}`
}

/** The save databases on this device: one per slot and profile (profileSaveDir). */
async function saveDatabases(idb: IDBFactory): Promise<string[]> {
  if (typeof idb.databases !== 'function') return []
  try {
    return (await idb.databases()).map((d) => d.name ?? '').filter((n) => n.startsWith(slotSaveDir('')))
  } catch {
    return []
  }
}

/** Whether a save database (profileSaveDir) is `profile`'s, in whichever slot. */
function profileOwns(profile: string): (name: string) => boolean {
  const p = profile.toLowerCase()
  return (name) => {
    const at = name.indexOf('~')
    return p === DEFAULT_PROFILE.toLowerCase() ? at < 0 : at >= 0 && name.slice(at + 1) === p
  }
}

/** A profile's save databases, one per slot it has played in. */
export async function profileDatabases(profile: string, idb: IDBFactory = indexedDB): Promise<string[]> {
  return (await saveDatabases(idb)).filter(profileOwns(profile))
}

/**
 * Delete a profile's saves in every slot: the IndexedDB database each slot's
 * directory is (profileSaveDir), what was noted of them (saves.ts), and its
 * rc file (rc.ts).
 * A database open in another tab keeps its pin until the actual delete succeeds.
 */
export async function deleteProfileSaves(profile: string, idb: IDBFactory = indexedDB): Promise<void> {
  forgetSaveNotes(profileOwns(profile))
  forgetRc(profile)
  await Promise.all(
    (await profileDatabases(profile, idb)).map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const req = idb.deleteDatabase(name)
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            globalThis.localStorage?.removeItem(CHARACTER_BUILD + name)
            resolve()
          }
        }),
    ),
  )
}

/**
 * Whether any profile has a character saved in a slot: a `.cs` file under
 * `saves/` in one of its databases (IDBFS keeps each file under its full
 * path, in `FILE_DATA`). A database that cannot be read counts as holding
 * one, so a slot is never dropped on a guess.
 */
export async function hasSaves(slot: string, idb: IDBFactory = indexedDB): Promise<boolean> {
  const stem = slotSaveDir(slot)
  const names = (await saveDatabases(idb)).filter((n) => n === stem || n.startsWith(stem + '~'))
  const found = await Promise.all(names.map((name) => holdsSave(idb, name)))
  return found.some(Boolean)
}

async function holdsSave(idb: IDBFactory, name: string): Promise<boolean> {
  const files = await saveFiles(idb, name)
  return files === null || files.length > 0
}

/**
 * The saved characters in one save directory's database: the `.cs` files
 * under `saves/`, by their full path. Null when the database cannot be read.
 */
export async function saveFiles(idb: IDBFactory, name: string): Promise<string[] | null> {
  return (await fileKeys(idb, name))?.filter((k) => /\/saves\/[^/]+\.cs$/.test(k)) ?? null
}

const SAVE_DB_VERSION = 21 // Emscripten IDBFS
const SAVE_DB_OPEN_TIMEOUT = 5000
const SAVE_DB_IO_TIMEOUT = 30_000

/** Opening a missing database for inspection must not leave an empty schema behind. */
function openSaveDatabase(idb: IDBFactory, name: string, create: true): Promise<IDBDatabase>
function openSaveDatabase(idb: IDBFactory, name: string, create?: false): Promise<IDBDatabase | null>
function openSaveDatabase(idb: IDBFactory, name: string, create = false): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const req = create ? idb.open(name, SAVE_DB_VERSION) : idb.open(name)
    let abandoned = false
    let missing = false
    const fail = (message: string) => {
      abandoned = true
      clearTimeout(timeout)
      reject(new Error(message))
    }
    const timeout = setTimeout(() => fail('Timed out opening save database.'), SAVE_DB_OPEN_TIMEOUT)
    req.onblocked = () => fail('Save database is blocked by another tab.')
    req.onupgradeneeded = () => {
      const tx = req.transaction!
      if (abandoned || !create) {
        missing = !abandoned
        tx.abort()
        return
      }
      const db = req.result
      const store = db.objectStoreNames.contains('FILE_DATA') ? tx.objectStore('FILE_DATA') : db.createObjectStore('FILE_DATA')
      if (!store.indexNames.contains('timestamp')) store.createIndex('timestamp', 'timestamp', { unique: false })
    }
    req.onerror = () => {
      clearTimeout(timeout)
      if (missing) resolve(null)
      else reject(req.error)
    }
    req.onsuccess = () => {
      clearTimeout(timeout)
      const db = req.result
      if (abandoned) db.close()
      else resolve(db)
    }
  })
}

function saveTransaction(tx: IDBTransaction, mode: 'reading' | 'writing'): Promise<void> {
  return new Promise((resolve, reject) => {
    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      try { tx.abort() } catch { /* An already finished transaction will deliver its result. */ }
    }, SAVE_DB_IO_TIMEOUT)
    tx.oncomplete = () => { clearTimeout(timeout); resolve() }
    tx.onabort = () => {
      clearTimeout(timeout)
      reject(timedOut ? new Error(`Timed out ${mode} save database.`) : tx.error ?? new Error('Could not access save database.'))
    }
  })
}

/** Every file and directory in one save directory's database, by its full path. Null when the database cannot be read. */
export async function fileKeys(idb: IDBFactory, name: string): Promise<string[] | null> {
  let db: IDBDatabase | null = null
  try {
    db = await openSaveDatabase(idb, name)
    if (!db?.objectStoreNames.contains('FILE_DATA')) return []
    const tx = db.transaction('FILE_DATA')
    const keys = tx.objectStore('FILE_DATA').getAllKeys()
    await saveTransaction(tx, 'reading')
    return keys.result.filter((key): key is string => typeof key === 'string')
  } catch {
    return null
  } finally {
    db?.close()
  }
}

/** Read all files from an existing IDBFS save database without creating one as a side effect. */
export async function readSaveDatabase(idb: IDBFactory, name: string): Promise<Record<string, Uint8Array> | null> {
  const db = await openSaveDatabase(idb, name)
  if (!db) return null
  try {
    if (!db.objectStoreNames.contains('FILE_DATA')) return {}
    const tx = db.transaction('FILE_DATA', 'readonly')
    const store = tx.objectStore('FILE_DATA')
    // Queue both reads at once; traversing a cursor needs one browser callback per file.
    const keys = store.getAllKeys()
    const values = store.getAll()
    await saveTransaction(tx, 'reading')
    const files: Record<string, Uint8Array> = {}
    for (const [i, key] of keys.result.entries()) {
      if (typeof key !== 'string') continue
      const raw: unknown = values.result[i]
      const contents = (raw as { contents?: unknown } | undefined)?.contents
      if (contents instanceof ArrayBuffer) files[key] = new Uint8Array(contents).slice()
      else if (ArrayBuffer.isView(contents)) files[key] = new Uint8Array(contents.buffer, contents.byteOffset, contents.byteLength).slice()
    }
    return files
  } finally {
    db.close()
  }
}

/**
 * Write a full IDBFS file tree into `name`. Creates the standard Emscripten
 * IDBFS schema (version 21, `FILE_DATA` object store with `timestamp` index)
 * when the target device has not started this game version yet, so importing
 * works on a freshly installed device.
 */
export async function writeSaveDatabase(idb: IDBFactory, name: string, files: Record<string, Uint8Array>): Promise<void> {
  const db = await openSaveDatabase(idb, name, true)
  try {
    const tx = db.transaction('FILE_DATA', 'readwrite')
    const store = tx.objectStore('FILE_DATA')
    const now = new Date()
    const dirs = new Set<string>()
    for (const path of Object.keys(files)) {
      let idx = path.indexOf('/', 1)
      while (idx > 0) {
        const dir = path.slice(0, idx)
        if (dir.startsWith(name)) dirs.add(dir)
        idx = path.indexOf('/', idx + 1)
      }
    }
    dirs.add(name)
    const done = saveTransaction(tx, 'writing')
    try {
      store.clear()
      for (const dir of dirs) store.put({ timestamp: now, mode: 16895 }, dir)
      for (const [path, contents] of Object.entries(files)) {
        store.put({ timestamp: now, mode: 33206, contents: new Int8Array(contents.slice().buffer) }, path)
      }
    } catch (error) {
      tx.abort()
      await done.catch(() => {})
      throw error
    }
    await done
  } finally {
    db.close()
  }
}

/** The channels engine/build.sh publishes, each an engine.json under the engine base. */
export const CHANNEL_NAMES = ['stable', 'trunk'] as const
