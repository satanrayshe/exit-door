import { AppConfig } from '@/constants/app-config'
import type { Door } from '@/constants/theme'

export type Fiat = { code: string; perUsd: number }
export type Meta = { source: string; attribution: { text: string; url: string }; at: string }

export type Bag = {
  mint: string
  symbol: string
  name: string
  image: string | null
  amount: number
  raw: string | null
  decimals: number | null
  priced: boolean
  priceUsd: number | null
  change24hPct: number | null
  paperUsd: number
  liquidityUsd: number
  exitUsd: number
  haircutUsd: number
  haircutPct: number
  doorWidthUsd: number
  door: Door
  topPool: { address: string; name: string; dex: string | null; createdAt: string | null; liquidityUsd: number | null } | null
}

export type BagsResponse = Meta & {
  owner: string
  fiat: Fiat
  totals: { paperUsd: number; exitUsd: number; haircutUsd: number; haircutPct: number; unpricedCount: number }
  bags: Bag[]
  skipped: number
}

export type Flag = { level: 'good' | 'warn' | 'bad'; title: string; detail: string }

export type DoorResponse = Meta & {
  token: {
    mint: string
    symbol: string
    name: string
    image: string | null
    decimals: number
    coingeckoId: string | null
    priceUsd: number | null
    marketCapUsd: number | null
    liquidityUsd: number
    volume24hUsd: number | null
    change24hPct: number | null
    fromDayHighPct: number | null
    trustScore: number | null
    holderCount: number | null
    top10Pct: number | null
  }
  size: { usd: number; exitUsd: number; haircutUsd: number; haircutPct: number; buyImpactPct: number; door: Door }
  doorWidthUsd: number
  flags: Flag[]
  flow: { windowMinutes: number; trades: number; buyUsd: number; sellUsd: number; netUsd: number; largestSellUsd: number } | null
  pools: {
    address: string
    name: string
    dex: string | null
    createdAt: string | null
    liquidityUsd: number | null
    volume24hUsd: number | null
    buys24h: number | null
    sells24h: number | null
  }[]
  poolCount: number
  candles: { t: number; close: number; volumeUsd: number }[]
  topHolders: { rank: number; address: string; percentage: string; label?: string | null }[] | null
  fiat: Fiat
}

export type Trending = Meta & {
  tokens: { mint: string; symbol: string; pool: string; liquidityUsd: number | null; change24hPct: number | null; createdAt: string | null }[]
}

export type QuoteResponse = { outUsd: number | null; minOutUsd?: number; priceImpactPct?: number; route?: string[]; error?: string }

export type DrillState = { cluster: 'devnet'; mint: string; relayer: string; bagSize: number; balance: number }

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${AppConfig.api}${path}`, init)
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.')
  }
  let body: unknown = null
  try {
    body = await res.json()
  } catch {
    // Non-JSON error page from the host.
  }
  if (!res.ok) {
    const message = (body as { error?: string } | null)?.error || `The server answered ${res.status}.`
    throw new ApiError(res.status, message)
  }
  return body as T
}

const post = <T>(path: string, data: unknown) =>
  request<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })

export const api = {
  bags: (owner: string, fiat: string) => request<BagsResponse>(`/api/bags?owner=${owner}&fiat=${fiat}`),
  door: (mint: string, usd: number, fiat: string) =>
    request<DoorResponse>(`/api/door?mint=${mint}&usd=${Math.max(1, Math.round(usd * 100) / 100)}&fiat=${fiat}`),
  watch: (items: { mint: string; amount: number }[]) =>
    request<Meta & { bags: Bag[] }>(`/api/watch?items=${items.map((i) => `${i.mint}:${i.amount}`).join(',')}`),
  trending: () => request<Trending>('/api/trending'),
  search: (query: string) => request<Trending>(`/api/search?q=${encodeURIComponent(query)}`),
  sample: () => request<{ address: string; note: string }>('/api/sample'),
  quote: (mint: string, raw: string) => request<QuoteResponse>(`/api/quote?mint=${mint}&raw=${raw}`),
  swap: (owner: string, mint: string, raw: string, slippageBps: number) =>
    post<{ transaction: string; outUsd: number; minOutUsd: number; priceImpactPct: number; route: string[] }>('/api/swap', {
      owner,
      mint,
      raw,
      slippageBps,
    }),
  drill: (owner: string) => request<DrillState>(`/api/drill?owner=${owner}`),
  drillStart: (owner: string) => post<{ signature: string | null; balance: number }>('/api/drill', { action: 'start', owner }),
  drillBuild: (owner: string, memo: string) =>
    post<{ transaction: string; amount: number }>('/api/drill', { action: 'build', owner, memo }),
  drillSend: (transaction: string) => post<{ signature: string; owner: string }>('/api/drill', { action: 'send', transaction }),
}
