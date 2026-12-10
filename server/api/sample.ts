// GET /api/sample
// A public wallet to try the app with: one that recently bought in a trending Solana pool.
// It is picked fresh from CoinGecko trade data, so it is never a fixed or made-up address.
import { NETWORK, onchain, PoolResource, poolTrades } from '../lib/cg'
import { handle, meta, num } from '../lib/http'

export default handle(async (_req, res) => {
  const r = await onchain<{ data: PoolResource[] }>(`/networks/${NETWORK}/trending_pools`, { page: 1 }, 120_000)
  // Prefer thinner pools: their traders are the ones holding long-tail bags.
  const pools = r.data
    .filter((p) => (num(p.attributes.reserve_in_usd) ?? 0) > 5_000)
    .sort((a, b) => (num(a.attributes.reserve_in_usd) ?? 0) - (num(b.attributes.reserve_in_usd) ?? 0))
    .slice(0, 3)
  for (const pool of pools) {
    const trades = await poolTrades(pool.attributes.address).catch(() => null)
    const buys = (trades?.data ?? [])
      .filter((t) => t.attributes.kind === 'buy')
      .sort((a, b) => Number(b.attributes.volume_in_usd) - Number(a.attributes.volume_in_usd))
    const pick = buys[0]
    if (pick) {
      res.status(200).json({
        address: pick.attributes.tx_from_address,
        note: `Bought in the trending pool ${pool.attributes.name} recently.`,
        ...meta(),
      })
      return
    }
  }
  res.status(503).json({ error: 'No sample wallet available right now. Paste any Solana address instead.' })
}, 300)
