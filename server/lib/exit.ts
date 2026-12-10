// Exit maths. Everything here is a pure function so it can be unit tested.
//
// Model: a token's pools are treated as one constant-product pool. For constant-product pools
// quoted at the same price this is exact, because the best split across them is proportional
// to depth. `liquidityUsd` is the reserve on both sides, as CoinGecko reports it, so the quote
// side a seller can drain is half of it.

export const DEFAULT_FEE_BPS = 30

export type ExitEstimate = {
  exitUsd: number
  haircutUsd: number
  haircutPct: number
}

export function exitEstimate(paperUsd: number, liquidityUsd: number, feeBps = DEFAULT_FEE_BPS): ExitEstimate {
  if (!(paperUsd > 0)) return { exitUsd: 0, haircutUsd: 0, haircutPct: 0 }
  const quoteSide = liquidityUsd / 2
  if (!(quoteSide > 0)) return { exitUsd: 0, haircutUsd: paperUsd, haircutPct: 100 }
  const sold = paperUsd * (1 - feeBps / 10_000)
  const exitUsd = (quoteSide * sold) / (quoteSide + sold)
  return { exitUsd, haircutUsd: paperUsd - exitUsd, haircutPct: (1 - exitUsd / paperUsd) * 100 }
}

// Largest bag (in paper USD) that can be sold while losing no more than `maxHaircutPct`.
export function doorWidthUsd(liquidityUsd: number, maxHaircutPct = 10, feeBps = DEFAULT_FEE_BPS): number {
  const quoteSide = liquidityUsd / 2
  const keep = 1 - maxHaircutPct / 100
  const f = 1 - feeBps / 10_000
  if (!(quoteSide > 0) || keep >= f) return 0
  // keep = Q*f / (Q + V*f)  =>  V = Q * (f - keep) / (keep * f)
  return (quoteSide * (f - keep)) / (keep * f)
}

// Price a buyer pays above the listed price for a buy of `buyUsd`, in percent.
export function buyImpactPct(buyUsd: number, liquidityUsd: number, feeBps = DEFAULT_FEE_BPS): number {
  const quoteSide = liquidityUsd / 2
  if (!(quoteSide > 0) || !(buyUsd > 0)) return 0
  const paid = buyUsd * (1 - feeBps / 10_000)
  // Average execution price relative to spot is (Q + paid) / Q, then the fee on top.
  return ((quoteSide + paid) / quoteSide / (1 - feeBps / 10_000) - 1) * 100
}

export type Door = 'open' | 'narrowing' | 'tight' | 'shut' | 'none'

export function doorFor(haircutPct: number, hasPool: boolean): Door {
  if (!hasPool) return 'none'
  if (haircutPct < 2) return 'open'
  if (haircutPct < 10) return 'narrowing'
  if (haircutPct < 30) return 'tight'
  return 'shut'
}
