// GET /api/door?mint=<token>&usd=500&fiat=inr
// Door check for one token: can a position of this size get out, and what could shut the door.
import { NETWORK, onchain, poolOhlcvHourly, PoolResource, poolTrades, tokenInfo, tokenPools, tokensMulti, topHolders, usdRate } from '../lib/cg'
import { buildFlags, tradeFlow } from '../lib/door'
import { buyImpactPct, doorFor, doorWidthUsd, exitEstimate } from '../lib/exit'
import { BadRequest, handle, isAddress, meta, num, q } from '../lib/http'

export default handle(async (req, res) => {
  let mint = q(req, 'mint') as string
  if (!isAddress(mint)) throw new BadRequest('mint must be a Solana token address')
  const sizeUsd = Math.min(Math.max(Number(q(req, 'usd') || 500), 1), 1e9)
  const fiat = (q(req, 'fiat') || 'usd').toLowerCase()

  let [multi, poolsRes, infoRes, rate] = await Promise.all([
    tokensMulti([mint]),
    tokenPools(mint).catch(() => ({ data: [] })),
    tokenInfo(mint).catch(() => null),
    usdRate(fiat).catch(() => null),
  ])
  let token = multi.data?.[0]?.attributes
  if (!token) {
    // Links to pool pages carry the pool address. If this is a pool, check its base token instead.
    const asPool = await onchain<{ data: PoolResource }>(`/networks/${NETWORK}/pools/${mint}`, {}, 300_000).catch(() => null)
    const base = asPool?.data?.relationships?.base_token?.data.id.replace(`${NETWORK}_`, '')
    if (base && isAddress(base)) {
      mint = base
      ;[multi, poolsRes, infoRes] = await Promise.all([tokensMulti([mint]), tokenPools(mint).catch(() => ({ data: [] })), tokenInfo(mint).catch(() => null)])
      token = multi.data?.[0]?.attributes
    }
  }
  if (!token) {
    res.status(404).json({ error: 'CoinGecko has no on-chain data for this address. Check that it is a Solana token mint.' })
    return
  }
  const pools = [...poolsRes.data].sort((a, b) => (num(b.attributes.reserve_in_usd) ?? 0) - (num(a.attributes.reserve_in_usd) ?? 0))
  const topPool = pools[0] ?? null
  const liquidityUsd = num(token.total_reserve_in_usd) ?? 0
  // A dead pool can report a reserve valued at a stale price, far above the token's total. When
  // the pools add up to more than twice the total, show each pool's share of the total instead.
  const poolSum = pools.reduce((sum, p) => sum + (num(p.attributes.reserve_in_usd) ?? 0), 0)
  const poolShare = (reserve: number | null) => (reserve !== null && poolSum > liquidityUsd * 2 ? (reserve / poolSum) * liquidityUsd : reserve)
  const marketCapUsd = num(token.market_cap_usd) ?? num(token.fdv_usd)

  const [tradesRes, ohlcvRes, holdersRes] = await Promise.all([
    topPool ? poolTrades(topPool.attributes.address).catch(() => null) : null,
    topPool ? poolOhlcvHourly(topPool.attributes.address).catch(() => null) : null,
    topHolders(mint),
  ])
  const flow = tradesRes ? tradeFlow(tradesRes.data) : null
  const info = infoRes?.data.attributes ?? null
  const est = exitEstimate(sizeUsd, liquidityUsd)
  const candles = (ohlcvRes?.data.attributes.ohlcv_list ?? []).map((c) => ({ t: c[0], close: c[4], volumeUsd: c[5] })).reverse()
  const high = candles.slice(-24).reduce((m, c) => Math.max(m, c.close), 0)
  const priceUsd = num(token.price_usd)

  res.status(200).json({
    token: {
      mint,
      symbol: token.symbol,
      name: token.name,
      image: token.image_url && token.image_url !== 'missing.png' ? token.image_url : null,
      decimals: token.decimals,
      coingeckoId: token.coingecko_coin_id,
      priceUsd,
      marketCapUsd,
      liquidityUsd,
      volume24hUsd: num(token.volume_usd?.h24),
      change24hPct: num(topPool?.attributes.price_change_percentage?.h24),
      fromDayHighPct: high > 0 && priceUsd ? (priceUsd / high - 1) * 100 : null,
      trustScore: info?.gt_score ?? null,
      holderCount: info?.holders?.count ?? null,
      top10Pct: num(info?.holders?.distribution_percentage?.top_10),
    },
    size: {
      usd: sizeUsd,
      exitUsd: est.exitUsd,
      haircutUsd: est.haircutUsd,
      haircutPct: est.haircutPct,
      buyImpactPct: buyImpactPct(sizeUsd, liquidityUsd),
      door: doorFor(est.haircutPct, liquidityUsd > 0 && priceUsd !== null),
    },
    doorWidthUsd: doorWidthUsd(liquidityUsd),
    flags: buildFlags({ info, topPool, liquidityUsd, marketCapUsd, flow }),
    flow,
    pools: pools.slice(0, 5).map((p) => ({
      address: p.attributes.address,
      name: p.attributes.name,
      dex: p.relationships?.dex?.data.id ?? null,
      createdAt: p.attributes.pool_created_at,
      liquidityUsd: poolShare(num(p.attributes.reserve_in_usd)),
      volume24hUsd: num(p.attributes.volume_usd?.h24),
      buys24h: p.attributes.transactions?.h24?.buys ?? null,
      sells24h: p.attributes.transactions?.h24?.sells ?? null,
    })),
    poolCount: pools.length,
    candles,
    topHolders: holdersRes?.data.attributes.holders ?? null,
    fiat: rate ? { code: fiat, perUsd: rate } : { code: 'usd', perUsd: 1 },
    ...meta(),
  })
}, 20)
