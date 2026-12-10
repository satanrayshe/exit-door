import { MULTI_BATCH, PoolResource, TokenResource, tokensMulti } from './cg'
import { Door, doorFor, doorWidthUsd, exitEstimate } from './exit'
import { num } from './http'
import { WSOL } from './rpc'

export type BagInput = { mint: string; amount: number; raw?: string; decimals?: number }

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

const MAX_MINTS = 120

// Prices a list of holdings with CoinGecko on-chain data and attaches the exit estimate.
export async function priceBags(inputs: BagInput[]): Promise<{ bags: Bag[]; skipped: number }> {
  const list = inputs.slice(0, MAX_MINTS)
  const tokens = new Map<string, TokenResource>()
  const pools = new Map<string, PoolResource>()
  const batches: string[][] = []
  for (let i = 0; i < list.length; i += MULTI_BATCH) batches.push(list.slice(i, i + MULTI_BATCH).map((b) => b.mint))
  const results = await Promise.all(batches.map((b) => tokensMulti(b)))
  for (const r of results) {
    for (const t of r.data ?? []) tokens.set(t.attributes.address, t)
    for (const p of r.included ?? []) pools.set(p.id, p)
  }

  const bags: Bag[] = list.map((h) => {
    const t = tokens.get(h.mint)
    const a = t?.attributes
    const priceUsd = num(a?.price_usd)
    const liquidityUsd = num(a?.total_reserve_in_usd) ?? 0
    const poolId = t?.relationships?.top_pools?.data?.[0]?.id
    const pool = poolId ? pools.get(poolId) : undefined
    const priced = priceUsd !== null && liquidityUsd > 0
    const paperUsd = priceUsd !== null ? priceUsd * h.amount : 0
    const est = exitEstimate(paperUsd, liquidityUsd)
    const isSol = h.mint === WSOL
    return {
      mint: h.mint,
      symbol: isSol ? 'SOL' : (a?.symbol ?? `${h.mint.slice(0, 4)}…`),
      name: isSol ? 'Solana' : (a?.name ?? 'Unknown token'),
      image: a?.image_url && a.image_url !== 'missing.png' ? a.image_url : null,
      amount: h.amount,
      raw: h.raw ?? null,
      decimals: h.decimals ?? a?.decimals ?? null,
      priced,
      priceUsd,
      change24hPct: num(pool?.attributes.price_change_percentage?.h24),
      paperUsd,
      liquidityUsd,
      exitUsd: est.exitUsd,
      haircutUsd: est.haircutUsd,
      haircutPct: est.haircutPct,
      doorWidthUsd: doorWidthUsd(liquidityUsd),
      door: doorFor(est.haircutPct, priced),
      topPool: pool
        ? {
            address: pool.attributes.address,
            name: pool.attributes.name,
            dex: pool.relationships?.dex?.data.id ?? null,
            createdAt: pool.attributes.pool_created_at,
            liquidityUsd: num(pool.attributes.reserve_in_usd),
          }
        : null,
    }
  })
  bags.sort((x, y) => y.paperUsd - x.paperUsd)
  return { bags, skipped: Math.max(0, inputs.length - list.length) }
}

export function totals(bags: Bag[]) {
  const priced = bags.filter((b) => b.priced)
  const paperUsd = priced.reduce((s, b) => s + b.paperUsd, 0)
  const exitUsd = priced.reduce((s, b) => s + b.exitUsd, 0)
  return {
    paperUsd,
    exitUsd,
    haircutUsd: paperUsd - exitUsd,
    haircutPct: paperUsd > 0 ? (1 - exitUsd / paperUsd) * 100 : 0,
    unpricedCount: bags.length - priced.length,
  }
}
