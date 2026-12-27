import { describe, expect, it } from 'vitest'
import { CHARACTER_BUILD, SAVE_NOTE_KEY, SAVE_TRANSFER_LIMIT, SAVE_TRANSFER_WINDOW_MS, exportSave, getSaveTransferQuota, importSave, recordSaveTransferUse, type EngineInfo } from '../src/index.js'

interface FakeRecord {
  timestamp: Date
  mode: number
  contents?: Int8Array | Uint8Array
}

function fakeIdb(initial: Record<string, Record<string, Uint8Array | Int8Array | null>> = {}) {
  const dbs = new Map<string, Map<string, FakeRecord>>()
  for (const [name, entries] of Object.entries(initial)) {
    const map = new Map<string, FakeRecord>()
    for (const [key, bytes] of Object.entries(entries)) {
      map.set(key, bytes ? { timestamp: new Date(), mode: 33206, contents: bytes } : { timestamp: new Date(), mode: 16895 })
    }
    dbs.set(name, map)
  }

  const req = <T>(result: T) => {
    const r = { result } as { result: T; onsuccess?: () => void; onerror?: () => void }
    queueMicrotask(() => r.onsuccess?.())
    return r
  }

  const idb = {
    databases: async () => [...dbs.keys()].map((name) => ({ name })),
    open(name: string, version?: number) {
      const existed = dbs.has(name)
      const r = {
        result: null as unknown,
        transaction: null as unknown,
        error: null as Error | null,
        onupgradeneeded: undefined as (() => void) | undefined,
        onsuccess: undefined as (() => void) | undefined,
        onerror: undefined as (() => void) | undefined,
      }
      queueMicrotask(() => {
        if (!existed) dbs.set(name, new Map())
        const files = dbs.get(name)!
        const tx = {
          abort() { r.error = new Error('aborted') },
          oncomplete: undefined as (() => void) | undefined,
          onabort: undefined as (() => void) | undefined,
          onerror: undefined as (() => void) | undefined,
          objectStore: () => store,
        }
        const store = {
          indexNames: { contains: () => true },
          createIndex: () => {},
          getAllKeys: () => req([...files.keys()]),
          clear: () => { files.clear() },
          put: (value: FakeRecord, key: string) => { files.set(key, value) },
          getAll: () => req([...files.values()]),
        }
        const db = {
          objectStoreNames: { contains: (s: string) => s === 'FILE_DATA' },
          createObjectStore: () => store,
          transaction: () => {
            queueMicrotask(() => tx.oncomplete?.())
            return tx
          },
          close() {},
        }
        r.result = db
        r.transaction = tx
        if (!existed) r.onupgradeneeded?.()
        if (r.error) {
          dbs.delete(name)
          r.onerror?.()
          return
        }
        r.onsuccess?.()
      })
      return r
    },
  } as unknown as IDBFactory

  return { idb, dbs }
}

function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get length() { return data.size },
    clear() { data.clear() },
    key(i: number) { return [...data.keys()][i] ?? null },
    getItem(k: string) { return data.get(k) ?? null },
    setItem(k: string, v: string) { data.set(k, v) },
    removeItem(k: string) { data.delete(k) },
  }
}

const trunkEngine: EngineInfo = {
  channel: 'trunk',
  commit: 'abcdef1234',
  build: 'abcdef1234-r1',
  version: '0.35-a0-1079-ga0251cc2b5',
  stamp: '2026-12-01',
  gamedata: 'trunk-1',
  files: [],
}

const stableEngine: EngineInfo = {
  channel: 'stable',
  commit: '1122334455',
  build: '1122334455-r1',
  version: '0.34.1-4-g0e95e087e2',
  stamp: '2026-12-01',
  gamedata: '0.34-1',
  files: [],
}

const bytes = (s: string) => new Int8Array(new TextEncoder().encode(s).buffer)

describe('offline save transfer', () => {
  it('exports a save from one device and imports it onto a fresh device with no existing database', async () => {
    const phone = fakeIdb({
      '/crawl-trunk': {
        '/crawl-trunk/saves': null,
        '/crawl-trunk/saves/Player.cs': bytes('save-binary-payload'),
        '/crawl-trunk/saves/Player.cs.001': bytes('level-data'),
      },
    })
    const phoneStorage = fakeStorage({
      [SAVE_NOTE_KEY + '/crawl-trunk']: 'L12 MiBe, D:11',
    })

    const pack = await exportSave(phone.idb, phoneStorage, trunkEngine, 'Player')
    expect(pack.format).toBe('orbrun-save')
    expect(pack.channel).toBe('trunk')
    expect(pack.slot).toBe('trunk')
    expect(pack.note).toBe('L12 MiBe, D:11')
    expect(Object.keys(pack.files).sort()).toEqual(['saves/Player.cs', 'saves/Player.cs.001'])

    // Fresh desktop browser: database does not exist yet
    const desktop = fakeIdb()
    const desktopStorage = fakeStorage()
    const result = await importSave(desktop.idb, desktopStorage, pack, 'Player', [trunkEngine])
    expect(result).toEqual({ channel: 'trunk', slot: 'trunk', replaced: false })
    expect(desktop.dbs.has('/crawl-trunk')).toBe(true)
    const importedFile = desktop.dbs.get('/crawl-trunk')?.get('/crawl-trunk/saves/Player.cs')?.contents
    expect(new TextDecoder().decode(importedFile)).toBe('save-binary-payload')
    expect(desktopStorage.getItem(SAVE_NOTE_KEY + '/crawl-trunk')).toBe('L12 MiBe, D:11')
    expect(JSON.parse(desktopStorage.getItem(CHARACTER_BUILD + '/crawl-trunk') ?? '{}').build).toBe('abcdef1234-r1')
  })

  it('asks before replacing an existing save and honours cancellation', async () => {
    const phone = fakeIdb({
      '/crawl-0.34': { '/crawl-0.34/saves/Player.cs': bytes('new-save') },
    })
    const pack = await exportSave(phone.idb, fakeStorage(), stableEngine, 'Player')

    const desktop = fakeIdb({
      '/crawl-0.34': { '/crawl-0.34/saves/Player.cs': bytes('old-save') },
    })
    const cancelled = await importSave(desktop.idb, fakeStorage(), pack, 'Player', [stableEngine], {
      confirmReplace: () => false,
    })
    expect(cancelled.cancelled).toBe(true)
    expect(new TextDecoder().decode(desktop.dbs.get('/crawl-0.34')?.get('/crawl-0.34/saves/Player.cs')?.contents)).toBe('old-save')

    const confirmed = await importSave(desktop.idb, fakeStorage(), pack, 'Player', [stableEngine], {
      confirmReplace: () => true,
    })
    expect(confirmed).toEqual({ channel: 'stable', slot: '0.34', replaced: true })
    expect(new TextDecoder().decode(desktop.dbs.get('/crawl-0.34')?.get('/crawl-0.34/saves/Player.cs')?.contents)).toBe('new-save')
  })

  it('preserves high-bit binary bytes verbatim across export and import', async () => {
    const rawBytes = new Uint8Array([0x00, 0x7f, 0x80, 0xfe, 0xff, 0x42])
    const phone = fakeIdb({
      '/crawl-trunk': {
        '/crawl-trunk/saves/Player.cs': new Int8Array(rawBytes.buffer),
      },
    })
    const pack = await exportSave(phone.idb, fakeStorage(), trunkEngine, 'Player')
    const desktop = fakeIdb()
    await importSave(desktop.idb, fakeStorage(), pack, 'Player', [trunkEngine])
    const written = desktop.dbs.get('/crawl-trunk')?.get('/crawl-trunk/saves/Player.cs')?.contents
    expect(written).toBeInstanceOf(Int8Array)
    const roundTripped = new Uint8Array(written!.buffer, written!.byteOffset, written!.byteLength)
    expect([...roundTripped]).toEqual([...rawBytes])
  })

  it('rejects mismatched engines and unsafe paths', async () => {
    const phone = fakeIdb({
      '/crawl-trunk': { '/crawl-trunk/saves/Player.cs': bytes('payload') },
    })
    const pack = await exportSave(phone.idb, fakeStorage(), trunkEngine, 'Player')
    await expect(importSave(fakeIdb().idb, fakeStorage(), pack, 'Player', [stableEngine])).rejects.toThrow(/Install matching DCSS Trunk/)

    const badPathPack = { ...pack, files: { '../evil.cs': pack.files['saves/Player.cs'] } }
    await expect(importSave(fakeIdb().idb, fakeStorage(), badPathPack, 'Player', [trunkEngine])).rejects.toThrow(/invalid path/)
  })

  it('tracks 24h transfer quota and unlocks after the oldest use expires', () => {
    const storage = fakeStorage()
    const t0 = 1_700_000_000_000
    expect(getSaveTransferQuota(storage, t0)).toEqual({
      limit: SAVE_TRANSFER_LIMIT,
      used: 0,
      remaining: 3,
      nextUnlockAt: null,
    })

    recordSaveTransferUse(storage, t0)
    recordSaveTransferUse(storage, t0 + 10_000)
    const after3 = recordSaveTransferUse(storage, t0 + 20_000)
    expect(after3.used).toBe(3)
    expect(after3.remaining).toBe(0)
    expect(after3.nextUnlockAt).toBe(t0 + SAVE_TRANSFER_WINDOW_MS)

    const beforeExpiry = getSaveTransferQuota(storage, t0 + SAVE_TRANSFER_WINDOW_MS - 1)
    expect(beforeExpiry.remaining).toBe(0)

    const afterExpiry = getSaveTransferQuota(storage, t0 + SAVE_TRANSFER_WINDOW_MS)
    expect(afterExpiry.used).toBe(2)
    expect(afterExpiry.remaining).toBe(1)
    expect(afterExpiry.nextUnlockAt).toBeNull()
  })

  it('does not create quota use when export fails because this version has no character', async () => {
    const storage = fakeStorage()
    const device = fakeIdb()
    await expect(exportSave(device.idb, storage, stableEngine, 'Player')).rejects.toThrow(/No saved character/)
    expect(device.dbs.size).toBe(0)
    expect(getSaveTransferQuota(storage).used).toBe(0)
  })

  it('reads known databases when databases() is unavailable, and resolves blocked key reads', async () => {
    const source = fakeIdb({ '/crawl-trunk': { '/crawl-trunk/saves/Player.cs': bytes('payload') } })
    const legacy = Object.create(source.idb) as IDBFactory
    Object.defineProperty(legacy, 'databases', { value: undefined })
    await expect(exportSave(legacy, fakeStorage(), trunkEngine, 'Player')).resolves.toMatchObject({ channel: 'trunk' })

    const blocked = { open: () => ({ set onblocked(fn: (() => void) | null) { queueMicrotask(() => fn?.()) } }) } as unknown as IDBFactory
    const { fileKeys } = await import('../src/channels.js')
    await expect(fileKeys(blocked, '/crawl-trunk')).resolves.toBeNull()
  })

  it('does not consume quota for a cancelled replacement import', async () => {
    const phone = fakeIdb({ '/crawl-trunk': { '/crawl-trunk/saves/Player.cs': bytes('save') } })
    const pack = await exportSave(phone.idb, fakeStorage(), trunkEngine, 'Player')
    const storage = fakeStorage()
    const target = fakeIdb({ '/crawl-trunk': { '/crawl-trunk/saves/Player.cs': bytes('existing') } })
    const result = await importSave(target.idb, storage, pack, 'Player', [trunkEngine], { confirmReplace: () => false })
    if (!result.cancelled) recordSaveTransferUse(storage)
    expect(getSaveTransferQuota(storage).used).toBe(0)
  })
})
