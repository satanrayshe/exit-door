// GET /api/quote?mint=<token>&raw=<amount in base units>
// Live route quote for selling the amount to USDC, to set next to the CoinGecko-based estimate.
import { quoteToUsdc, USDC } from '../lib/jupiter'
import { BadRequest, handle, isAddress, q } from '../lib/http'

export default handle(async (req, res) => {
  const mint = q(req, 'mint')
  const raw = q(req, 'raw') || ''
  if (!isAddress(mint)) throw new BadRequest('mint must be a Solana token address')
  if (!/^[1-9]\d{0,29}$/.test(raw)) throw new BadRequest('raw must be a positive integer amount in base units')
  if (mint === USDC) {
    res.status(200).json({ outUsd: Number(raw) / 1e6, priceImpactPct: 0, route: [] })
    return
  }
  try {
    const quote = await quoteToUsdc(mint, raw)
    res.status(200).json({
      outUsd: Number(quote.outAmount) / 1e6,
      minOutUsd: Number(quote.otherAmountThreshold) / 1e6,
      priceImpactPct: Number(quote.priceImpactPct) * 100,
      route: quote.routePlan.map((r) => r.swapInfo.label),
    })
  } catch (e) {
    res.status(200).json({ outUsd: null, error: e instanceof Error ? e.message : 'No route' })
  }
}, 10)
