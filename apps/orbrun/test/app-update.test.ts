import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/servers', async (orig) => ({ ...(await orig<object>()), offlineRuns: () => true }))

const origin = 'https://polished-crawl.com'
const bundle = (version: string) => origin + '/assets/main-' + version + '.js'

async function page({ current = 'v1', active = 'v1', deployed = current, installing = false, online = true, failed = false } = {}) {
  vi.resetModules()
  const p = { busy: false, resting: true, onLine: online, deployed, ready: true }
  const window = new EventTarget()
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    querySelector: () => ({ src: bundle(current) }),
  })
  class Channel {
    port1 = { close() {}, onmessage: (_: { data: unknown }) => {} }
    port2 = { close() {}, postMessage: (data: unknown) => this.port1.onmessage({ data }) }
  }
  const worker = (version: string, state = 'activated') => Object.assign(new EventTarget(), {
    state,
    postMessage(m: { type: string; url: string }, [port]: Channel['port2'][]) {
      port.postMessage(m.url === bundle(version) && (m.type !== 'ready' || p.ready))
    },
  })
  const found = worker('v2', 'installing')
  const update = vi.fn(async () => {})
  if (failed) update.mockRejectedValueOnce(new Error('Network unavailable'))
  const reg = { update, installing: installing ? found : null, waiting: null, active: active ? worker(active) : null }
  const sw = Object.assign(new EventTarget(), {
    controller: reg.active,
    register: async () => reg,
    getRegistration: async () => reg,
  })
  const reload = vi.fn()
  const fetch = vi.fn(async () => new Response(`<script type="module" src="${bundle(p.deployed)}"></script>`))
  vi.stubGlobal('MessageChannel', Channel)
  vi.stubGlobal('navigator', { serviceWorker: sw, get onLine() { return p.onLine } })
  vi.stubGlobal('location', { origin, href: origin + '/', reload })
  vi.stubGlobal('window', window)
  vi.stubGlobal('document', document)
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('DOMParser', class {
    parseFromString(html: string) {
      return { querySelector: () => ({ getAttribute: () => html.match(/src="([^"]+)"/)?.[1] }) }
    }
  })
  const { appSettled, keepEngines, updateApp } = await import('../src/engines')
  keepEngines(() => p.busy, () => p.resting)
  const flush = () => vi.advanceTimersByTimeAsync(0)
  const takeOver = async (version: string) => {
    sw.controller = reg.active = worker(version)
    sw.dispatchEvent(new Event('controllerchange'))
    await flush()
  }
  const resume = async () => {
    document.hidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
  }
  const reconnect = async () => {
    p.onLine = true
    window.dispatchEvent(new Event('online'))
    await flush()
  }
  const installed = () => {
    found.state = 'activated'
    found.dispatchEvent(new Event('statechange'))
  }
  return Object.assign(p, { appSettled, updateApp, reload, update, fetch, installed, takeOver, document, resume, reconnect, flush })
}

describe('switching to a new version of the app', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reloads after takeover when the live and cached shell are ready at home', async () => {
    const p = await page()
    await p.flush()
    p.deployed = 'v2'
    await p.takeOver('v2')
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('recovers a cached launch when the newest worker already controls the page', async () => {
    const p = await page({ active: 'v2', deployed: 'v2' })
    await p.flush()
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('leaves a network-loaded page alone when it is ahead of the worker', async () => {
    const p = await page({ current: 'v2' })
    await p.flush()
    await p.takeOver('v2')
    expect(p.reload).not.toHaveBeenCalled()
  })

  it('skips the extra network request when the page and worker agree', async () => {
    const p = await page()
    await p.flush()
    expect(p.fetch).not.toHaveBeenCalled()
    expect(p.reload).not.toHaveBeenCalled()
  })

  it('waits until the newer shell can also be loaded offline', async () => {
    const p = await page({ active: 'v2', deployed: 'v2' })
    p.ready = false
    await p.flush()
    expect(p.reload).not.toHaveBeenCalled()
    p.ready = true
    await vi.advanceTimersByTimeAsync(15_000)
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload for the first install', async () => {
    const p = await page({ active: '' })
    await p.flush()
    await p.takeOver('v1')
    expect(p.reload).not.toHaveBeenCalled()
    expect(p.fetch).not.toHaveBeenCalled()
  })

  it('waits for the idle home screen when the player is in a game or on another screen', async () => {
    const p = await page()
    await p.flush()
    p.busy = true
    p.deployed = 'v2'
    await p.takeOver('v2')
    p.busy = false
    p.resting = false
    p.updateApp()
    expect(p.reload).not.toHaveBeenCalled()
    p.resting = true
    p.updateApp()
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('checks again on foregrounding within the ordinary cooldown', async () => {
    const p = await page()
    await p.flush()
    p.document.hidden = true
    p.document.dispatchEvent(new Event('visibilitychange'))
    expect(p.update).toHaveBeenCalledTimes(1)
    await p.resume()
    expect(p.update).toHaveBeenCalledTimes(2)
  })

  it('checks as soon as the connection returns and waits to reload while hidden', async () => {
    const p = await page({ active: 'v2', deployed: 'v2', online: false })
    await p.flush()
    p.document.hidden = true
    await p.reconnect()
    expect(p.update).not.toHaveBeenCalled()
    expect(p.reload).not.toHaveBeenCalled()
    await p.resume()
    expect(p.update).toHaveBeenCalledTimes(1)
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('checks again on reconnect without waiting for the launch cooldown', async () => {
    const p = await page({ active: 'v2', deployed: 'v2', online: false })
    await p.flush()
    expect(p.update).not.toHaveBeenCalled()
    await p.reconnect()
    expect(p.update).toHaveBeenCalledTimes(1)
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('retries a failed launch check without a network event', async () => {
    const p = await page({ active: 'v2', deployed: 'v2', failed: true })
    await p.flush()
    expect(p.reload).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(p.update).toHaveBeenCalledTimes(2)
    expect(p.reload).toHaveBeenCalledTimes(1)
  })

  it('holds the downloads that wait on a new worker until installation completes', async () => {
    const p = await page({ installing: true })
    await p.flush()
    expect(p.update).toHaveBeenCalledTimes(1)
    const settled = vi.fn()
    void p.appSettled().then(settled)
    await vi.advanceTimersByTimeAsync(1000)
    expect(settled).not.toHaveBeenCalled()
    p.installed()
    await p.flush()
    expect(settled).toHaveBeenCalledOnce()
  })

  it('stops holding downloads when a new worker takes too long to install', async () => {
    const p = await page({ installing: true })
    const settled = vi.fn()
    void p.appSettled().then(settled)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(settled).toHaveBeenCalledOnce()
  })

  it('throttles and coalesces ordinary home-screen checks', async () => {
    const p = await page()
    await p.flush()
    p.update.mockClear()
    p.updateApp()
    expect(p.update).not.toHaveBeenCalled()
    vi.advanceTimersByTime(5 * 60_000 + 1)
    p.updateApp()
    p.updateApp()
    await p.flush()
    expect(p.update).toHaveBeenCalledTimes(1)
  })
})
