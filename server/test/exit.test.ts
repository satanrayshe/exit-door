import test from 'node:test'
import assert from 'node:assert/strict'
import { buyImpactPct, doorFor, doorWidthUsd, exitEstimate } from '../lib/exit'

test('a small bag in a deep pool loses about the fee', () => {
  const e = exitEstimate(100, 10_000_000)
  assert.ok(e.haircutPct > 0.29 && e.haircutPct < 0.31, String(e.haircutPct))
})

test('a bag as large as the quote side loses about half', () => {
  const e = exitEstimate(10_000, 20_000, 0)
  assert.equal(Math.round(e.exitUsd), 5_000)
  assert.equal(Math.round(e.haircutPct), 50)
})

test('no pool means no exit', () => {
  assert.deepEqual(exitEstimate(500, 0), { exitUsd: 0, haircutUsd: 500, haircutPct: 100 })
})

test('exit value never exceeds the quote side', () => {
  const e = exitEstimate(1e12, 50_000)
  assert.ok(e.exitUsd < 25_000)
})

test('door width inverts the estimate', () => {
  const liq = 80_000
  const width = doorWidthUsd(liq, 10)
  const e = exitEstimate(width, liq)
  assert.ok(Math.abs(e.haircutPct - 10) < 1e-6, String(e.haircutPct))
})

test('buy impact grows with size', () => {
  assert.ok(buyImpactPct(500, 40_000) > buyImpactPct(50, 40_000))
  assert.ok(Math.abs(buyImpactPct(1000, 20_000, 0) - 10) < 1e-9)
})

test('door labels', () => {
  assert.equal(doorFor(0.5, true), 'open')
  assert.equal(doorFor(5, true), 'narrowing')
  assert.equal(doorFor(20, true), 'tight')
  assert.equal(doorFor(60, true), 'shut')
  assert.equal(doorFor(0, false), 'none')
})
