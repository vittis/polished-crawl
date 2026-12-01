import { afterEach, expect, it, vi } from 'vitest'
import { ItemSearchHistory } from '../src/item-search-history'

afterEach(() => vi.unstubAllGlobals())

it('keeps ten distinct submitted queries, newest first, across games', () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  })
  const history = new ItemSearchHistory()
  for (let i = 0; i < 11; i++) history.record(`query ${i}`)
  for (const query of ['.', '?', ' ', 'query\r2', 'query 2']) history.record(query)

  expect(new ItemSearchHistory().recent()).toEqual([
    'query 2', 'query 10', 'query 9', 'query 8', 'query 7', 'query 6', 'query 5', 'query 4', 'query 3', 'query 1',
  ])
})
