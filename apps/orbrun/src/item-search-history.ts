const STORAGE_KEY = 'orbrun.item-search-history.v1'
const HISTORY_LIMIT = 10

function isSearchQuery(value: unknown): value is string {
  if (typeof value !== 'string' || /[\x00-\x1f\x7f]/.test(value)) return false
  const query = value.trim()
  return query !== '' && query !== '.' && query !== '?'
}

export class ItemSearchHistory {
  private queries: string[] = []
  private storageAvailable = true

  recent(): readonly string[] {
    if (!this.storageAvailable) return this.queries
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
      this.queries = Array.isArray(stored) ? [...new Set(stored.filter(isSearchQuery))].slice(0, HISTORY_LIMIT) : []
    } catch { /* Keep the searches submitted in this game if storage is unavailable. */ }
    return this.queries
  }

  record(query: string) {
    if (!isSearchQuery(query)) return
    this.queries = [query, ...this.recent().filter(previous => previous !== query)].slice(0, HISTORY_LIMIT)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.queries)) } catch { this.storageAvailable = false }
  }
}
