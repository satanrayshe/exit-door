// Small persistent stores on top of AsyncStorage. Each store is a JSON value with subscribers.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useSyncExternalStore } from 'react'

type Listener = () => void

export function createStore<T>(key: string, initial: T) {
  let value = initial
  let loaded = false
  const listeners = new Set<Listener>()
  const ready = AsyncStorage.getItem(key)
    .then((raw) => {
      if (raw) value = { ...(initial as object), ...JSON.parse(raw) } as T
    })
    .catch(() => {})
    .finally(() => {
      loaded = true
      listeners.forEach((l) => l())
    })

  const store = {
    ready,
    get: () => value,
    isLoaded: () => loaded,
    set(next: T | ((prev: T) => T)) {
      value = typeof next === 'function' ? (next as (p: T) => T)(value) : next
      listeners.forEach((l) => l())
      AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {})
    },
    subscribe(l: Listener) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
  return store
}

export function useStore<T>(store: ReturnType<typeof createStore<T>>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

// ---- Settings -----------------------------------------------------------------------------

export type Settings = {
  fiat: string
  // Wallet whose bags are shown. Empty means "the connected wallet".
  watchAddress: string
}

export const settingsStore = createStore<Settings>('exit-door/settings', { fiat: 'usd', watchAddress: '' })

// ---- Alarms -------------------------------------------------------------------------------

export type AlarmKind = 'haircut' | 'liquidity' | 'price'

export type Alarm = {
  id: string
  mint: string
  symbol: string
  amount: number
  kind: AlarmKind
  // haircut: fire when the haircut on the bag is at or above this percent.
  // liquidity / price: fire when the value has fallen this percent from the baseline.
  threshold: number
  baseline: number
  createdAt: number
  lastCheckedAt: number | null
  lastValue: number | null
  firedAt: number | null
}

export const alarmsStore = createStore<{ list: Alarm[]; lastRunAt: number | null; lastRunSource: string | null }>(
  'exit-door/alarms',
  { list: [], lastRunAt: null, lastRunSource: null },
)

// ---- Drill and check history --------------------------------------------------------------

export type DrillRun = { signature: string; amount: number; at: number; seconds: number }
export const drillStore = createStore<{ runs: DrillRun[] }>('exit-door/drills', { runs: [] })

export type RecentCheck = { mint: string; symbol: string; at: number }
export const recentStore = createStore<{ list: RecentCheck[] }>('exit-door/recent', { list: [] })

export function rememberCheck(mint: string, symbol: string) {
  recentStore.set((prev) => ({
    list: [{ mint, symbol, at: Date.now() }, ...prev.list.filter((r) => r.mint !== mint)].slice(0, 8),
  }))
}
