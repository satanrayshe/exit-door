// CoinGecko API client. The key stays on the server; the app only ever talks to this proxy.
//
// With COINGECKO_API_KEY set, on-chain data comes from the CoinGecko API on-chain endpoints.
// Without a key, the proxy falls back to CoinGecko's keyless public endpoints: the public
// CoinGecko API for prices and the GeckoTerminal public API (same data, lower limits) for
// on-chain data.

const KEY = (process.env.COINGECKO_API_KEY || '').trim()
const DEMO = (process.env.COINGECKO_PLAN || 'pro').trim().toLowerCase() === 'demo'

export const cgSource: 'coingecko-pro' | 'coingecko-demo' | 'coingecko-public' = KEY
  ? DEMO
    ? 'coingecko-demo'
    : 'coingecko-pro'
  : 'coingecko-public'

const CORE = KEY && !DEMO ? 'https://pro-api.coingecko.com/api/v3' : 'https://api.coingecko.com/api/v3'
const ONCHAIN = KEY ? `${CORE}/onchain` : 'https://api.geckoterminal.com/api/v2'

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json' }
  if (KEY) h[DEMO ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key'] = KEY
  return h
}

type CacheEntry = { at: number; value: unknown }
const cache = new Map<string, CacheEntry>()

export class UpstreamError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function getJson<T>(url: string, ttlMs: number): Promise<T> {
  const hit = cache.get(url)
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T
  let lastStatus = 0
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: headers() })
    if (res.ok) {
      const value = (await res.json()) as T
      cache.set(url, { at: Date.now(), value })
      if (cache.size > 500) cache.delete(cache.keys().next().value as string)
      return value
    }
    lastStatus = res.status
    if (res.status !== 429 && res.status < 500) break
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)))
  }
  // Serve stale data rather than nothing when the upstream is rate limiting.
  if (hit) return hit.value as T
  throw new UpstreamError(lastStatus, `CoinGecko API returned ${lastStatus}`)
}

export function onchain<T>(path: string, params: Record<string, string | number> = {}, ttlMs = 30_000): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()
  return getJson<T>(`${ONCHAIN}${path}${qs ? `?${qs}` : ''}`, ttlMs)
}

export function core<T>(path: string, params: Record<string, string | number> = {}, ttlMs = 60_000): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString()
  return getJson<T>(`${CORE}${path}${qs ? `?${qs}` : ''}`, ttlMs)
}

export const hasKey = Boolean(KEY)
// Addresses per multi-token call: 30 on public and Demo access, 50 on paid plans.
export const MULTI_BATCH = KEY && !DEMO ? 50 : 30

export const NETWORK = 'solana'

// ---- Typed slices of the responses we use -------------------------------------------------

export type PoolAttrs = {
  address: string
  name: string
  pool_created_at: string | null
  base_token_price_usd: string | null
  reserve_in_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  price_change_percentage: Record<string, string>
  transactions: Record<string, { buys: number; sells: number; buyers: number; sellers: number }>
  volume_usd: Record<string, string>
}

export type PoolResource = {
  id: string
  type: 'pool'
  attributes: PoolAttrs
  relationships?: {
    dex?: { data: { id: string } }
    base_token?: { data: { id: string } }
    quote_token?: { data: { id: string } }
  }
}

export type TokenAttrs = {
  address: string
  name: string
  symbol: string
  decimals: number
  image_url: string | null
  coingecko_coin_id: string | null
  price_usd: string | null
  fdv_usd: string | null
  market_cap_usd: string | null
  total_reserve_in_usd: string | null
  volume_usd: { h24: string | null }
}

export type TokenResource = {
  id: string
  type: 'token'
  attributes: TokenAttrs
  relationships?: { top_pools?: { data: { id: string }[] } }
}

export type TokenInfoAttrs = {
  address: string
  name: string
  symbol: string
  image_url: string | null
  coingecko_coin_id: string | null
  gt_score: number | null
  gt_score_details?: Record<string, number>
  categories?: string[]
  holders?: {
    count: number | null
    distribution_percentage?: { top_10?: string; '11_20'?: string; '21_40'?: string; rest?: string }
    last_updated?: string
  }
  mint_authority?: string | null
  freeze_authority?: string | null
  is_honeypot?: string | boolean | null
  developer_holding_percentage?: string | null
  websites?: string[]
  twitter_handle?: string | null
}

export type Trade = {
  attributes: {
    block_timestamp: string
    kind: 'buy' | 'sell'
    volume_in_usd: string
    tx_from_address: string
    tx_hash: string
  }
}

export async function tokensMulti(addresses: string[]) {
  return onchain<{ data: TokenResource[]; included?: PoolResource[] }>(
    `/networks/${NETWORK}/tokens/multi/${addresses.join(',')}`,
    { include: 'top_pools' },
  )
}

export async function tokenPools(address: string) {
  return onchain<{ data: PoolResource[] }>(`/networks/${NETWORK}/tokens/${address}/pools`, { page: 1 })
}

export async function tokenInfo(address: string) {
  return onchain<{ data: { attributes: TokenInfoAttrs } }>(`/networks/${NETWORK}/tokens/${address}/info`, {}, 300_000)
}

export async function poolTrades(pool: string) {
  return onchain<{ data: Trade[] }>(`/networks/${NETWORK}/pools/${pool}/trades`, {}, 20_000)
}

export async function poolOhlcvHourly(pool: string, limit = 48) {
  return onchain<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `/networks/${NETWORK}/pools/${pool}/ohlcv/hour`,
    { limit, currency: 'usd' },
    120_000,
  )
}

// Top holders is a paid-plan endpoint. Returns null when the current access level lacks it.
export async function topHolders(address: string) {
  if (!hasKey) return null
  try {
    return await onchain<{
      data: { attributes: { holders: { rank: number; address: string; percentage: string; label?: string | null }[] } }
    }>(`/networks/${NETWORK}/tokens/${address}/top_holders`, { holders: 10 }, 300_000)
  } catch {
    return null
  }
}

// USD to fiat rate from the simple price endpoint, using a USD stablecoin as the bridge.
export async function usdRate(fiat: string): Promise<number> {
  const f = fiat.toLowerCase()
  if (f === 'usd') return 1
  const d = await core<Record<string, Record<string, number>>>(
    '/simple/price',
    { ids: 'usd-coin', vs_currencies: `usd,${f}` },
    300_000,
  )
  const row = d['usd-coin']
  if (!row || !row.usd || !row[f]) throw new UpstreamError(400, `Unsupported currency: ${fiat}`)
  return row[f] / row.usd
}
