// Alarm rules and the check that evaluates them. The same check runs from the Alarms screen
// and from the background task.
import { api, type Bag } from '@/lib/api'
import { money, pct } from '@/lib/format'
import { fireAlarmNotification } from '@/lib/notify'
import { type Alarm, type AlarmKind, alarmsStore } from '@/lib/store'

export const KIND_LABEL: Record<AlarmKind, string> = {
  haircut: 'Haircut on my bag',
  liquidity: 'Liquidity falls',
  price: 'Price falls',
}

export function describe(a: Alarm): string {
  if (a.kind === 'haircut') return `Selling the bag would lose ${pct(a.threshold, 0)} or more`
  if (a.kind === 'liquidity') return `Liquidity falls ${pct(a.threshold, 0)} from ${money(a.baseline, undefined, true)}`
  return `Price falls ${pct(a.threshold, 0)} from ${money(a.baseline)}`
}

/** Current reading for a rule, and whether it trips. Pure, so it can be tested. */
export function evaluate(a: Alarm, bag: Bag): { value: number; tripped: boolean } {
  if (a.kind === 'haircut') {
    return { value: bag.haircutPct, tripped: bag.priced ? bag.haircutPct >= a.threshold : true }
  }
  const now = a.kind === 'liquidity' ? bag.liquidityUsd : (bag.priceUsd ?? 0)
  const fall = a.baseline > 0 ? (1 - now / a.baseline) * 100 : 0
  return { value: fall, tripped: fall >= a.threshold }
}

export function newAlarm(input: { bag: Bag; kind: AlarmKind; threshold: number }): Alarm {
  const { bag, kind, threshold } = input
  return {
    id: `${bag.mint}-${kind}-${Date.now()}`,
    mint: bag.mint,
    symbol: bag.symbol,
    amount: bag.amount,
    kind,
    threshold,
    baseline: kind === 'liquidity' ? bag.liquidityUsd : kind === 'price' ? (bag.priceUsd ?? 0) : 0,
    createdAt: Date.now(),
    lastCheckedAt: null,
    lastValue: null,
    firedAt: null,
  }
}

function message(a: Alarm, bag: Bag, value: number): { title: string; body: string } {
  const exit = `${money(bag.exitUsd)} of ${money(bag.paperUsd)}`
  if (a.kind === 'haircut') {
    return {
      title: `${a.symbol}: the exit is closing`,
      body: bag.priced ? `Selling your bag now would return ${exit}, a ${pct(value)} haircut.` : 'No pool with liquidity was found. The bag may not be sellable.',
    }
  }
  if (a.kind === 'liquidity') {
    return {
      title: `${a.symbol}: liquidity is leaving`,
      body: `Pool liquidity is down ${pct(value)} to ${money(bag.liquidityUsd, undefined, true)}. Your bag would return ${exit}.`,
    }
  }
  return { title: `${a.symbol}: price is down ${pct(value)}`, body: `Now ${money(bag.priceUsd)}. Your bag would return ${exit}.` }
}

let running: Promise<{ checked: number; fired: Alarm[] }> | null = null

export function runAlarmCheck(source: 'manual' | 'background'): Promise<{ checked: number; fired: Alarm[] }> {
  if (!running) {
    running = check(source).finally(() => {
      running = null
    })
  }
  return running
}

async function check(source: 'manual' | 'background') {
  await alarmsStore.ready
  const armed = alarmsStore.get().list.filter((a) => a.firedAt === null)
  if (!armed.length) {
    alarmsStore.set((s) => ({ ...s, lastRunAt: Date.now(), lastRunSource: source }))
    return { checked: 0, fired: [] }
  }
  const amounts = new Map<string, number>()
  for (const a of armed) amounts.set(a.mint, Math.max(amounts.get(a.mint) ?? 0, a.amount))
  const items = [...amounts].slice(0, 30).map(([mint, amount]) => ({ mint, amount }))
  const { bags } = await api.watch(items)
  const byMint = new Map(bags.map((b) => [b.mint, b]))
  const now = Date.now()
  const fired: Alarm[] = []
  const notes: { title: string; body: string; mint: string; amount: number }[] = []

  alarmsStore.set((s) => ({
    lastRunAt: now,
    lastRunSource: source,
    list: s.list.map((a) => {
      const bag = byMint.get(a.mint)
      if (!bag || a.firedAt !== null) return a
      // Each rule is judged on its own bag size, not the largest one watched for the token.
      const own = a.amount === bag.amount ? bag : rescale(bag, a.amount)
      const { value, tripped } = evaluate(a, own)
      const next = { ...a, lastCheckedAt: now, lastValue: value, firedAt: tripped ? now : null }
      if (tripped) {
        fired.push(next)
        notes.push({ ...message(a, own, value), mint: a.mint, amount: a.amount })
      }
      return next
    }),
  }))
  for (const n of notes) await fireAlarmNotification(n).catch(() => {})
  return { checked: armed.length, fired }
}

// Recomputes the exit figures of a priced bag for a different amount, with the same pool depth.
export function rescale(bag: Bag, amount: number): Bag {
  const paperUsd = (bag.priceUsd ?? 0) * amount
  const q = bag.liquidityUsd / 2
  const sold = paperUsd * 0.997
  const exitUsd = q > 0 && paperUsd > 0 ? (q * sold) / (q + sold) : 0
  return {
    ...bag,
    amount,
    paperUsd,
    exitUsd,
    haircutUsd: paperUsd - exitUsd,
    haircutPct: paperUsd > 0 ? (1 - exitUsd / paperUsd) * 100 : 0,
  }
}

export function removeAlarm(id: string) {
  alarmsStore.set((s) => ({ ...s, list: s.list.filter((a) => a.id !== id) }))
}

export function rearmAlarm(id: string, bag?: Bag) {
  alarmsStore.set((s) => ({
    ...s,
    list: s.list.map((a) =>
      a.id === id
        ? {
            ...a,
            firedAt: null,
            baseline: bag ? (a.kind === 'liquidity' ? bag.liquidityUsd : a.kind === 'price' ? (bag.priceUsd ?? a.baseline) : 0) : a.baseline,
          }
        : a,
    ),
  }))
}
