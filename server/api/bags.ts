// GET /api/bags?owner=<wallet>&fiat=inr
// What the wallet holds on mainnet, what it is worth on paper, and what selling it now would return.
import { usdRate } from '../lib/cg'
import { priceBags, totals } from '../lib/bags'
import { BadRequest, handle, isAddress, meta, q } from '../lib/http'
import { getHoldings } from '../lib/rpc'

export default handle(async (req, res) => {
  const owner = q(req, 'owner')
  if (!isAddress(owner)) throw new BadRequest('owner must be a Solana address')
  const fiat = (q(req, 'fiat') || 'usd').toLowerCase()
  const [holdings, rate] = await Promise.all([getHoldings(owner), usdRate(fiat).catch(() => null)])
  const { bags, skipped } = await priceBags(holdings)
  res.status(200).json({
    owner,
    fiat: rate ? { code: fiat, perUsd: rate } : { code: 'usd', perUsd: 1 },
    totals: totals(bags),
    bags,
    skipped,
    ...meta(),
  })
}, 20)
