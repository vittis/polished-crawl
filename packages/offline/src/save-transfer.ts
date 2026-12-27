import { buildOf, fileKeys, profileSaveDir, readSaveDatabase, slotOf, writeSaveDatabase, type EngineInfo } from './channels.js'
import { CHARACTER_BUILD, SAVE_NOTE_KEY } from './saves.js'

const FORMAT = 'orbrun-save'
const VERSION = 1
const MAX_FILE_BYTES = 32 * 1024 * 1024
const MAX_TOTAL_BYTES = 64 * 1024 * 1024
export const SAVE_TRANSFER_LIMIT = 3
export const SAVE_TRANSFER_WINDOW_MS = 24 * 60 * 60 * 1000
export const SAVE_TRANSFER_QUOTA_KEY = 'orbrun.saveTransfer.timestamps'

export interface SaveTransferQuota {
  limit: number
  used: number
  remaining: number
  /** Epoch ms when the next slot unlocks (oldest active timestamp + 24h), or null if slots remain. */
  nextUnlockAt: number | null
}

function readTransferTimestamps(storage: Storage, now: number): number[] {
  try {
    const raw = storage.getItem(SAVE_TRANSFER_QUOTA_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const cutoff = now - SAVE_TRANSFER_WINDOW_MS
    return parsed
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t) && t > cutoff && t <= now + 60_000)
      .sort((a, b) => a - b)
  } catch {
    return []
  }
}

export function getSaveTransferQuota(storage: Storage, now = Date.now()): SaveTransferQuota {
  const active = readTransferTimestamps(storage, now)
  const used = active.length
  const remaining = Math.max(0, SAVE_TRANSFER_LIMIT - used)
  const nextUnlockAt = remaining === 0 && active.length >= SAVE_TRANSFER_LIMIT
    ? active[active.length - SAVE_TRANSFER_LIMIT] + SAVE_TRANSFER_WINDOW_MS
    : null
  return { limit: SAVE_TRANSFER_LIMIT, used, remaining, nextUnlockAt }
}

export function recordSaveTransferUse(storage: Storage, now = Date.now()): SaveTransferQuota {
  const active = readTransferTimestamps(storage, now)
  active.push(now)
  try {
    storage.setItem(SAVE_TRANSFER_QUOTA_KEY, JSON.stringify(active))
  } catch {}
  return getSaveTransferQuota(storage, now)
}

export interface SaveTransfer {
  format: typeof FORMAT
  version: number
  exportedAt: string
  profile: string
  channel: 'stable' | 'trunk'
  slot: string
  note?: string
  engine: EngineInfo
  /** Paths relative to the profile's save directory, e.g. `saves/Player.cs`. */
  files: Record<string, string>
}

export function saveTransferDir(engine: Pick<EngineInfo, 'channel' | 'version'>, profile: string): string {
  return profileSaveDir(`/crawl-${slotOf(engine)}`, profile)
}

export async function exportSave(
  idb: IDBFactory,
  storage: Storage,
  engine: EngineInfo,
  profile: string,
  locks?: LockManager,
): Promise<SaveTransfer> {
  const slot = slotOf(engine)
  const channel: 'stable' | 'trunk' = engine.channel === 'trunk' ? 'trunk' : 'stable'
  const dir = profileSaveDir(`/crawl-${slot}`, profile)
  return withSaveLock(locks, dir, async () => {
    const raw = await readSaveDatabase(idb, dir)
    if (!raw) {
      try { storage.removeItem(SAVE_NOTE_KEY + dir) } catch {}
      throw new Error('No saved character was found for this game version.')
    }
    const files: Record<string, string> = {}
    let total = 0
    let character = false
    const prefix = `${dir}/`
    for (const [path, contents] of Object.entries(raw)) {
      if (!path.startsWith(prefix)) continue
      const rel = path.slice(prefix.length)
      if (!allowedRelPath(rel)) continue
      total += contents.byteLength
      if (contents.byteLength > MAX_FILE_BYTES || total > MAX_TOTAL_BYTES) {
        throw new Error('Save is too large to export.')
      }
      files[rel] = toBase64(contents)
      character ||= /^saves\/[^/]+\.cs$/.test(rel)
    }
    if (!character) {
      try { storage.removeItem(SAVE_NOTE_KEY + dir) } catch {}
      throw new Error('No saved character was found for this game version.')
    }
    let note: string | undefined
    try {
      note = storage.getItem(SAVE_NOTE_KEY + dir) ?? undefined
    } catch {}
    return {
      format: FORMAT,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      profile,
      channel,
      slot,
      ...(note ? { note } : {}),
      engine: { ...engine, build: buildOf(engine) },
      files,
    }
  })
}

export function parseSaveTransfer(value: unknown): SaveTransfer {
  if (!value || typeof value !== 'object') throw new Error('Invalid save file.')
  const pack = value as Partial<SaveTransfer>
  if (pack.format !== FORMAT || pack.version !== VERSION || !pack.engine || !pack.files || typeof pack.files !== 'object') {
    throw new Error('Unsupported save file format.')
  }
  if (pack.channel !== 'stable' && pack.channel !== 'trunk') {
    throw new Error('Unsupported save file format.')
  }
  if (typeof pack.engine.channel !== 'string' || typeof pack.engine.version !== 'string' || typeof pack.engine.commit !== 'string') {
    throw new Error('Unsupported save file format.')
  }
  const slot = typeof pack.slot === 'string' && /^(?:trunk|\d+\.\d+)$/.test(pack.slot) ? pack.slot : slotOf(pack.engine)
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: typeof pack.exportedAt === 'string' ? pack.exportedAt : '',
    profile: typeof pack.profile === 'string' ? pack.profile : 'Player',
    channel: pack.channel,
    slot,
    note: typeof pack.note === 'string' ? pack.note : undefined,
    engine: pack.engine,
    files: pack.files as Record<string, string>,
  }
}

export async function hasExistingSave(idb: IDBFactory, engine: Pick<EngineInfo, 'channel' | 'version'>, profile: string): Promise<boolean> {
  const dir = saveTransferDir(engine, profile)
  const keys = await fileKeys(idb, dir)
  if (keys === null) throw new Error('Could not access save database.')
  return keys.some((k) => /\/saves\/[^/]+\.cs$/.test(k))
}

export async function importSave(
  idb: IDBFactory,
  storage: Storage,
  value: unknown,
  profile: string,
  installed: EngineInfo[],
  options?: { confirmReplace?: () => Promise<boolean> | boolean; locks?: LockManager },
): Promise<{ channel: 'stable' | 'trunk'; slot: string; replaced: boolean; cancelled?: boolean }> {
  const pack = parseSaveTransfer(value)
  const expectedSlot = slotOf(pack.engine)
  const engine = installed.find(
    (item) =>
      item.channel === pack.engine.channel &&
      item.version === pack.engine.version &&
      item.commit === pack.engine.commit &&
      buildOf(item) === buildOf(pack.engine),
  )
  if (!engine) {
    throw new Error(`Install matching DCSS ${pack.channel === 'trunk' ? 'Trunk' : 'Stable'} (${pack.engine.version}) before importing this save.`)
  }
  const dir = profileSaveDir(`/crawl-${expectedSlot}`, profile)
  const files: Record<string, Uint8Array> = {}
  let total = 0
  let character = false
  for (const [rawPath, encoded] of Object.entries(pack.files)) {
    if (typeof encoded !== 'string') throw new Error('Save file contains an invalid path or entry.')
    // Accept both relative paths (`saves/Player.cs`) and legacy full paths (`/crawl-trunk/saves/Player.cs`).
    let rel = rawPath
    if (rawPath.startsWith('/')) {
      const m = /^\/crawl-(?:trunk|\d+\.\d+)(?:~[^/]+)?\/(.+)$/.exec(rawPath)
      if (!m) throw new Error('Save file contains an invalid path or entry.')
      rel = m[1]
    }
    if (!allowedRelPath(rel)) throw new Error('Save file contains an invalid path or entry.')
    let bytes: Uint8Array
    try {
      bytes = fromBase64(encoded)
    } catch {
      throw new Error('Save file contains invalid data.')
    }
    total += bytes.byteLength
    if (bytes.byteLength > MAX_FILE_BYTES || total > MAX_TOTAL_BYTES) {
      throw new Error('Save file is too large to import.')
    }
    files[`${dir}/${rel}`] = bytes
    character ||= /^saves\/[^/]+\.cs$/.test(rel)
  }
  if (!character) throw new Error('Save file does not contain a character save.')
  return withSaveLock(options?.locks, dir, async () => {
    const replacing = await hasExistingSave(idb, engine, profile)
    if (replacing) {
      const ok = options?.confirmReplace ? await options.confirmReplace() : typeof confirm === 'function' ? confirm('Replace the saved character for this game version?') : false
      if (!ok) return { channel: pack.channel, slot: expectedSlot, replaced: false, cancelled: true }
    }
    await writeSaveDatabase(idb, dir, files)
    try {
      storage.setItem(CHARACTER_BUILD + dir, JSON.stringify(engine))
      if (pack.note) storage.setItem(SAVE_NOTE_KEY + dir, pack.note)
      else storage.removeItem(SAVE_NOTE_KEY + dir)
    } catch {}
    return { channel: pack.channel, slot: expectedSlot, replaced: replacing }
  })
}

function withSaveLock<T>(locks: LockManager | undefined, dir: string, work: () => Promise<T>): Promise<T> {
  return !locks?.request ? work() : locks.request('orbrun.save:' + dir, { ifAvailable: true }, async (lock) => {
    if (!lock) throw new Error('This save is currently open in another tab.')
    return await work()
  }) as Promise<T>
}

function allowedRelPath(path: string): boolean {
  if (!path || path.length >= 1024) return false
  if (path.startsWith('/') || path.endsWith('/')) return false
  if (path.includes('\\') || path.includes('\0')) return false
  return !path.split('/').some((seg) => !seg || seg === '.' || seg === '..')
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text)) throw new Error('bad base64')
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}
