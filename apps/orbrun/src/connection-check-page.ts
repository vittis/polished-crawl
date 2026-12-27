import servers from '../data/servers.json'
import { checkConnection } from './connection-check'
import { initI18n, isZh } from './i18n'
import { shellText as tr } from './i18n/shell'

await initI18n()
const select = document.querySelector<HTMLSelectElement>('#server')!
const start = document.querySelector<HTMLButtonElement>('#start')!
const cancel = document.querySelector<HTMLButtonElement>('#cancel')!
const result = document.querySelector<HTMLElement>('#result')!
if (isZh()) {
  document.title = '连接测试 · Polished Crawl'
  const heading = document.querySelector('h1')
  if (heading) heading.textContent = '连接测试'
  const label = document.querySelector('label[for="server"]')
  if (label) label.textContent = tr('Server')
  start.textContent = '开始测试'
  cancel.textContent = tr('Cancel')
  if (result.textContent === 'Ready.') result.textContent = '就绪。'
  const back = document.querySelector('a[href="/"]')
  if (back) back.textContent = '返回应用'
}
for (const server of servers) select.add(new Option(`${server.name} · ${tr(server.location)}`, server.id))
select.value = 'cbrg'
let active: AbortController | null = null
start.addEventListener('click', async () => {
  if (active) return
  const server = servers.find((s) => s.id === select.value)!
  const controller = active = new AbortController()
  start.disabled = select.disabled = true
  cancel.disabled = false
  result.textContent = tr(`Connecting to ${server.name}…`)
  try {
    const samples = await checkConnection(server.ws, controller.signal, (xs) => {
      result.textContent = isZh()
        ? `${server.name}：已收到 ${xs.length}/8 次响应\n最新延迟：${Math.round(xs.at(-1)!)} 毫秒`
        : `${server.name}: ${xs.length}/8 responses\nLatest: ${Math.round(xs.at(-1)!)} ms`
    })
    const sorted = [...samples].sort((a, b) => a - b)
    result.textContent = isZh()
      ? `${server.name} · ${server.host}\n典型延迟（中位数）：${Math.round((sorted[3] + sorted[4]) / 2)} 毫秒\n最快：${Math.round(sorted[0])} 毫秒\n最慢：${Math.round(sorted[7])} 毫秒\n采样：${samples.map(Math.round).join('、')} 毫秒`
      : `${server.name} · ${server.host}\nTypical (median): ${Math.round((sorted[3] + sorted[4]) / 2)} ms\nFastest: ${Math.round(sorted[0])} ms\nSlowest: ${Math.round(sorted[7])} ms\nSamples: ${samples.map(Math.round).join(', ')} ms`
  } catch (error) {
    result.textContent = error instanceof Error ? tr(error.message) : tr('The check failed. Please try again.')
  } finally {
    active = null
    start.disabled = select.disabled = false
    cancel.disabled = true
  }
})
cancel.addEventListener('click', () => active?.abort())
document.addEventListener('visibilitychange', () => { if (document.hidden) active?.abort() })
window.addEventListener('pagehide', () => active?.abort())
