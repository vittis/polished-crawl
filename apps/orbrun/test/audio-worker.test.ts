import { afterEach, expect, it, vi } from 'vitest'
import { PackWorker } from '../src/audio/worker-client'
import { downloadOSP } from '../src/audio/store'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('terminates a stuck matcher and rejects pending and subsequent work', async () => {
  vi.useFakeTimers()
  const terminate = vi.fn()
  vi.stubGlobal('Worker', class { postMessage() {}; terminate = terminate })
  const worker = new PackWorker()
  const match = expect(worker.match([{ text: 'a'.repeat(100), freshFrom: 0 }])).rejects.toThrow('took too long')
  const asset = expect(worker.asset('hit.wav')).rejects.toThrow('took too long')
  await vi.advanceTimersByTimeAsync(1000)
  await Promise.all([match, asset])
  expect(terminate).toHaveBeenCalledOnce()
  await expect(worker.match([])).rejects.toThrow('unavailable')
})

it('accepts chunked downloads without Content-Length and rejects oversized headers before reading', async () => {
  const progress: number[] = []
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))))
  expect((await downloadOSP(new AbortController().signal, n => progress.push(n))).size).toBe(3)
  expect(progress).toEqual([0, 3])
  const cancel = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream({ cancel }), { headers: { 'content-length': String(65 * 1024 * 1024) } })))
  await expect(downloadOSP(new AbortController().signal, () => {})).rejects.toThrow('64 MB')
  expect(cancel).toHaveBeenCalledOnce()
})

it('lets a progressing download take longer than the former two-minute deadline', async () => {
  vi.useFakeTimers()
  let stream!: ReadableStreamDefaultController<Uint8Array>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream({ start: c => { stream = c } }), { headers: { 'content-length': '6' } })))
  const progress = vi.fn()
  const download = downloadOSP(new AbortController().signal, progress)
  for (let i = 0; i < 6; i++) {
    await vi.advanceTimersByTimeAsync(25_000)
    stream.enqueue(new Uint8Array([i]))
  }
  stream.close()
  expect((await download).size).toBe(6)
  expect(progress).toHaveBeenLastCalledWith(6, 6)
})

it('aborts a stalled download and distinguishes manual cancellation', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn((_url: string, { signal }: RequestInit) =>
    Promise.resolve(new Response(new ReadableStream({ start: c => {
      signal!.addEventListener('abort', () => c.error(signal!.reason), { once: true })
    } }))))
  vi.stubGlobal('fetch', fetch)
  const stalled = expect(downloadOSP(new AbortController().signal, () => {})).rejects.toThrow('OSP download timed out')
  await vi.advanceTimersByTimeAsync(30_000)
  await stalled
  const operation = new AbortController()
  const cancelled = expect(downloadOSP(operation.signal, () => {})).rejects.toThrow('cancelled')
  operation.abort(new Error('cancelled'))
  await cancelled
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('does not install a truncated response or the HTML fallback', async () => {
  const signal = new AbortController().signal
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1]), { headers: { 'content-length': '2' } })))
  await expect(downloadOSP(signal, () => {})).rejects.toThrow('incomplete')
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })))
  await expect(downloadOSP(signal, () => {})).rejects.toThrow('Could not download OSP')
})
