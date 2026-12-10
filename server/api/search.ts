// GET /api/search?q=<name or ticker>
// Finds Solana tokens by name through CoinGecko's on-chain pool search.
import { NETWORK, onchain, PoolResource } from '../lib/cg'
import { BadRequest, handle, meta, num, q } from '../lib/http'

export default handle(async (req, res) => {
  const query = (q(req, 'q') || '').trim().slice(0, 40)
  if (query.length < 2) throw new BadRequest('q must be at least 2 characters')
  const r = await onchain<{ data: PoolResource[] }>('/search/pools', { query, network: NETWORK, page: 1 }, 60_000)
  const best = new Map<string, { mint: string; symbol: string; pool: string; liquidityUsd: number | null; change24hPct: number | null; createdAt: string | null }>()
  for (const p of r.data) {
    const mint = p.relationships?.base_token?.data.id.replace(`${NETWORK}_`, '')
    if (!mint) continue
    const liquidityUsd = num(p.attributes.reserve_in_usd)
    const prev = best.get(mint)
    if (prev && (prev.liquidityUsd ?? 0) >= (liquidityUsd ?? 0)) continue
    best.set(mint, {
      mint,
      symbol: p.attributes.name.split(' / ')[0],
      pool: p.attributes.address,
      liquidityUsd,
      change24hPct: num(p.attributes.price_change_percentage?.h24),
      createdAt: p.attributes.pool_created_at,
    })
  }
  const tokens = [...best.values()].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0)).slice(0, 10)
  res.status(200).json({ tokens, ...meta() })
}, 60)
