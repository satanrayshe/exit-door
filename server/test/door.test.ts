import test from 'node:test'
import assert from 'node:assert/strict'
import { buildFlags, tradeFlow } from '../lib/door'
import type { Trade } from '../lib/cg'

const now = Date.parse('2026-12-10T12:00:00Z')
const trade = (minsAgo: number, kind: 'buy' | 'sell', usd: number): Trade => ({
  attributes: {
    block_timestamp: new Date(now - minsAgo * 60_000).toISOString(),
    kind,
    volume_in_usd: String(usd),
    tx_from_address: 'x',
    tx_hash: 'y',
  },
})

test('trade flow sums only the window', () => {
  const f = tradeFlow([trade(5, 'buy', 100), trade(10, 'sell', 400), trade(90, 'sell', 9999)], 60, now)
  assert.ok(f)
  assert.equal(f.trades, 2)
  assert.equal(f.netUsd, -300)
  assert.equal(f.largestSellUsd, 400)
  assert.equal(f.windowMinutes, 10)
})

test('no trades in the window gives null', () => {
  assert.equal(tradeFlow([trade(120, 'buy', 5)], 60, now), null)
})

test('no liquidity short-circuits to a single flag', () => {
  const flags = buildFlags({ info: null, topPool: null, liquidityUsd: 0, marketCapUsd: null, flow: null })
  assert.equal(flags.length, 1)
  assert.equal(flags[0].title, 'No pool found')
})

test('active authorities and concentration are flagged as bad', () => {
  const flags = buildFlags({
    info: {
      address: 'a', name: 'n', symbol: 's', image_url: null, coingecko_coin_id: null, gt_score: null,
      mint_authority: 'yes', freeze_authority: 'yes',
      holders: { count: 10, distribution_percentage: { top_10: '81.2' } },
    },
    topPool: null,
    liquidityUsd: 10_000,
    marketCapUsd: 5_000_000,
    flow: tradeFlow([trade(1, 'sell', 900), trade(2, 'sell', 50), trade(3, 'buy', 10), trade(4, 'sell', 5), trade(5, 'sell', 5)], 60, now),
    now,
  })
  const bad = flags.filter((f) => f.level === 'bad').map((f) => f.title)
  assert.ok(bad.includes('More tokens can be minted'))
  assert.ok(bad.includes('Your tokens can be frozen'))
  assert.ok(bad.includes('Ten wallets hold 81%'))
  assert.ok(bad.includes('Price is thinly backed'))
  assert.ok(flags.some((f) => f.title === 'A large holder just sold'))
  assert.ok(flags.some((f) => f.title === 'More selling than buying right now'))
})
