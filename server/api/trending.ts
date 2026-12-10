// GET /api/trending
// Tokens from CoinGecko's trending Solana pools, as one-tap examples for the door check.
import { NETWORK, onchain, PoolResource } from '../lib/cg'
import { handle, meta, num } from '../lib/http'

const QUOTES = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
])

export default handle(async (_req, res) => {
  const r = await onchain<{ data: PoolResource[] }>(`/networks/${NETWORK}/trending_pools`, { page: 1 }, 120_000)
  const seen = new Set<string>()
  const tokens = []
  for (const p of r.data) {
    const mint = p.relationships?.base_token?.data.id.replace(`${NETWORK}_`, '')
    if (!mint || QUOTES.has(mint) || seen.has(mint)) continue
    seen.add(mint)
    tokens.push({
      mint,
      symbol: p.attributes.name.split(' / ')[0],
      pool: p.attributes.address,
      liquidityUsd: num(p.attributes.reserve_in_usd),
      change24hPct: num(p.attributes.price_change_percentage?.h24),
      createdAt: p.attributes.pool_created_at,
    })
    if (tokens.length >= 12) break
  }
  res.status(200).json({ tokens, ...meta() })
}, 120)
