const KEY = 'orbrun:offline-diagnostic:v1'

export interface OfflineDiagnostic {
  mark(stage: string): void
}

/** Read the last saved startup milestones on this device, if any. */
export function readOfflineDiagnostic(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}

/** A bounded local snapshot, written only at startup milestones. */
export function beginOfflineDiagnostic(): OfflineDiagnostic {
  const started = performance.now()
  const lines: string[] = []
  const mark = (stage: string) => {
    if (lines.length >= 20) return
    lines.push(`${Math.round(performance.now() - started)} ms — ${stage}`)
    try { localStorage.setItem(KEY, lines.join('\n')) } catch { /* storage unavailable */ }
  }
  mark('开始离线游戏')
  return { mark }
}
