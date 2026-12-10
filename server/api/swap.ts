// POST /api/swap { owner, mint, raw, slippageBps }
// Builds the mainnet exit swap (token to USDC) for the wallet to sign. Nothing is signed here.
import { buildSwap, quoteToUsdc } from '../lib/jupiter'
import { BadRequest, handle, isAddress } from '../lib/http'

export default handle(async (req, res) => {
  if (req.method !== 'POST') throw new BadRequest('POST only')
  const { owner, mint, raw, slippageBps } = (req.body ?? {}) as Record<string, unknown>
  if (!isAddress(owner) || !isAddress(mint)) throw new BadRequest('owner and mint must be Solana addresses')
  if (typeof raw !== 'string' || !/^[1-9]\d{0,29}$/.test(raw)) throw new BadRequest('raw must be a positive integer string')
  const slip = Math.min(Math.max(Number(slippageBps) || 100, 10), 5000)
  const quote = await quoteToUsdc(mint, raw, slip)
  const built = await buildSwap(quote, owner)
  res.status(200).json({
    transaction: built.swapTransaction,
    lastValidBlockHeight: built.lastValidBlockHeight,
    outUsd: Number(quote.outAmount) / 1e6,
    minOutUsd: Number(quote.otherAmountThreshold) / 1e6,
    priceImpactPct: Number(quote.priceImpactPct) * 100,
    route: quote.routePlan.map((r) => r.swapInfo.label),
  })
})
