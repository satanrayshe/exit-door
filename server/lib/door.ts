import { PoolResource, Trade, TokenInfoAttrs } from './cg'
import { num } from './http'

export type Flag = { level: 'good' | 'warn' | 'bad'; title: string; detail: string }

const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`

export function ageDays(createdAt: string | null | undefined, now = Date.now()): number | null {
  if (!createdAt) return null
  const t = Date.parse(createdAt)
  return Number.isFinite(t) ? (now - t) / 86_400_000 : null
}

export type TradeFlow = {
  windowMinutes: number
  trades: number
  buyUsd: number
  sellUsd: number
  netUsd: number
  largestSellUsd: number
}

// Net flow over the most recent trades of the main pool. The endpoint returns up to 300 trades
// from the last 24 hours, so the window is whatever those trades cover, capped at `maxMinutes`.
export function tradeFlow(trades: Trade[], maxMinutes = 60, now = Date.now()): TradeFlow | null {
  const cutoff = now - maxMinutes * 60_000
  let buyUsd = 0
  let sellUsd = 0
  let largestSellUsd = 0
  let count = 0
  let oldest = now
  for (const t of trades) {
    const at = Date.parse(t.attributes.block_timestamp)
    if (!Number.isFinite(at) || at < cutoff) continue
    const v = Number(t.attributes.volume_in_usd) || 0
    if (t.attributes.kind === 'sell') {
      sellUsd += v
      if (v > largestSellUsd) largestSellUsd = v
    } else {
      buyUsd += v
    }
    count++
    if (at < oldest) oldest = at
  }
  if (!count) return null
  return {
    windowMinutes: Math.max(1, Math.round((now - oldest) / 60_000)),
    trades: count,
    buyUsd,
    sellUsd,
    netUsd: buyUsd - sellUsd,
    largestSellUsd,
  }
}

export function buildFlags(input: {
  info: TokenInfoAttrs | null
  topPool: PoolResource | null
  liquidityUsd: number
  marketCapUsd: number | null
  flow: TradeFlow | null
  now?: number
}): Flag[] {
  const { info, topPool, liquidityUsd, marketCapUsd, flow } = input
  const flags: Flag[] = []

  if (!(liquidityUsd > 0)) {
    flags.push({ level: 'bad', title: 'No pool found', detail: 'There is nowhere on a DEX to sell this token right now.' })
    return flags
  }

  if (info) {
    if (info.is_honeypot === 'yes' || info.is_honeypot === true) {
      flags.push({ level: 'bad', title: 'Flagged as a honeypot', detail: 'Buyers may not be able to sell this token at all.' })
    }
    if (info.mint_authority && info.mint_authority !== 'no') {
      flags.push({ level: 'bad', title: 'More tokens can be minted', detail: 'The mint authority is still active, so supply can be inflated.' })
    } else if (info.mint_authority === 'no') {
      flags.push({ level: 'good', title: 'Supply is fixed', detail: 'The mint authority has been given up.' })
    }
    if (info.freeze_authority && info.freeze_authority !== 'no') {
      flags.push({ level: 'bad', title: 'Your tokens can be frozen', detail: 'The freeze authority is still active.' })
    } else if (info.freeze_authority === 'no') {
      flags.push({ level: 'good', title: 'Tokens cannot be frozen', detail: 'The freeze authority has been given up.' })
    }
    const top10 = num(info.holders?.distribution_percentage?.top_10)
    if (top10 !== null) {
      if (top10 >= 50) {
        flags.push({ level: 'bad', title: `Ten wallets hold ${top10.toFixed(0)}%`, detail: 'A few holders selling would empty the pool. Some of these can be exchange or pool wallets.' })
      } else if (top10 >= 25) {
        flags.push({ level: 'warn', title: `Ten wallets hold ${top10.toFixed(0)}%`, detail: 'Ownership is fairly concentrated.' })
      } else {
        flags.push({ level: 'good', title: `Top ten wallets hold ${top10.toFixed(0)}%`, detail: 'Ownership is spread out.' })
      }
    }
    const dev = num(info.developer_holding_percentage)
    if (dev !== null && dev >= 5) {
      flags.push({ level: 'warn', title: `The creator holds ${dev.toFixed(1)}%`, detail: 'The deployer wallet still has a large share.' })
    }
  }

  const age = ageDays(topPool?.attributes.pool_created_at, input.now)
  if (age !== null) {
    if (age < 1) {
      flags.push({ level: 'bad', title: 'Main pool is less than a day old', detail: 'Most new pools lose their liquidity within days.' })
    } else if (age < 7) {
      flags.push({ level: 'warn', title: `Main pool is ${Math.floor(age)} day${Math.floor(age) === 1 ? '' : 's'} old`, detail: 'Still very new.' })
    } else {
      flags.push({ level: 'good', title: `Main pool is ${age >= 60 ? `${Math.floor(age / 30)} months` : `${Math.floor(age)} days`} old`, detail: 'It has survived its first week.' })
    }
  }

  if (marketCapUsd && marketCapUsd > 0) {
    const backing = (liquidityUsd / marketCapUsd) * 100
    if (backing < 1 && info?.coingecko_coin_id) {
      // Listed coins usually trade on exchanges too, so thin DEX liquidity is a caution, not an alarm.
      flags.push({ level: 'warn', title: 'Little of its liquidity is on-chain', detail: `${usd(liquidityUsd)} sits in DEX pools against a ${usd(marketCapUsd)} valuation. Large sales may need an exchange.` })
    } else if (backing < 1) {
      flags.push({ level: 'bad', title: 'Price is thinly backed', detail: `${usd(liquidityUsd)} of liquidity stands behind a ${usd(marketCapUsd)} valuation (${backing.toFixed(2)}%).` })
    } else if (backing < 5) {
      flags.push({ level: 'warn', title: 'Liquidity is small next to the valuation', detail: `${usd(liquidityUsd)} of liquidity behind ${usd(marketCapUsd)} (${backing.toFixed(1)}%).` })
    }
  }

  if (flow && flow.trades >= 5) {
    const total = flow.buyUsd + flow.sellUsd
    if (total > 0 && flow.sellUsd / total >= 0.65) {
      flags.push({ level: 'warn', title: 'More selling than buying right now', detail: `${usd(flow.sellUsd)} sold against ${usd(flow.buyUsd)} bought in the last ${flow.windowMinutes} minutes.` })
    }
    if (flow.largestSellUsd > 0 && flow.largestSellUsd >= liquidityUsd * 0.05) {
      flags.push({ level: 'warn', title: 'A large holder just sold', detail: `One sale of ${usd(flow.largestSellUsd)} hit the main pool in the last ${flow.windowMinutes} minutes.` })
    }
  } else if (!flow) {
    flags.push({ level: 'warn', title: 'Nobody has traded it in the last hour', detail: 'A quiet pool can mean nobody is left to sell to.' })
  }

  return flags
}
