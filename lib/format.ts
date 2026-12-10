import type { Fiat } from '@/lib/api'

const SYMBOL: Record<string, string> = {
  usd: '$', inr: '₹', eur: '€', gbp: '£', ngn: '₦', php: '₱', brl: 'R$', idr: 'Rp', vnd: '₫', try: '₺', jpy: '¥', aud: 'A$', cad: 'C$', myr: 'RM',
}

export const FIATS = ['usd', 'inr', 'eur', 'gbp', 'ngn', 'php', 'brl', 'idr', 'vnd', 'try', 'myr', 'aud', 'cad', 'jpy']

function group(n: number, decimals: number): string {
  const [int, frac] = Math.abs(n).toFixed(decimals).split('.')
  const withCommas = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac ? `${withCommas}.${frac}` : withCommas
}

/** Money in the user's currency. `usd` is the amount in US dollars. */
export function money(usd: number | null | undefined, fiat: Fiat = { code: 'usd', perUsd: 1 }, compact = false): string {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return '—'
  const v = usd * fiat.perUsd
  const s = SYMBOL[fiat.code] ?? `${fiat.code.toUpperCase()} `
  const sign = v < 0 ? '-' : ''
  const a = Math.abs(v)
  if (compact) {
    if (a >= 1e9) return `${sign}${s}${(a / 1e9).toFixed(2)}B`
    if (a >= 1e6) return `${sign}${s}${(a / 1e6).toFixed(2)}M`
    if (a >= 1e4) return `${sign}${s}${(a / 1e3).toFixed(1)}K`
  }
  if (a > 0 && a < 0.01) return `${sign}${s}${a.toPrecision(2)}`
  return `${sign}${s}${group(a, a >= 1000 ? 0 : 2)}`
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${n.toFixed(Math.abs(n) >= 100 ? 0 : digits)}%`
}

export function signedPct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`
}

export function qty(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)}K`
  if (n >= 1) return group(n, n >= 100 ? 0 : 2)
  return n.toPrecision(3)
}

export function age(iso: string | null | undefined): string {
  if (!iso) return 'unknown age'
  const days = (Date.now() - Date.parse(iso)) / 86_400_000
  if (!Number.isFinite(days)) return 'unknown age'
  if (days < 1 / 24) return `${Math.max(1, Math.round(days * 1440))} min old`
  if (days < 1) return `${Math.round(days * 24)} h old`
  if (days < 60) return `${Math.floor(days)} d old`
  if (days < 730) return `${Math.floor(days / 30)} mo old`
  return `${Math.floor(days / 365)} y old`
}

export function ago(ts: number | null | undefined): string {
  if (!ts) return 'never'
  const s = Math.max(0, (Date.now() - ts) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

export const short = (a: string, n = 4) => (a.length > n * 2 + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a)

const BASE58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/** Pulls a Solana address out of pasted text or a link (GeckoTerminal, DEX Screener, Jupiter, Birdeye, Solscan, pump.fun). */
export function extractAddress(text: string): string | null {
  const found = text.match(BASE58)
  if (!found) return null
  // Links to pair pages often carry two addresses; the last one is usually the token.
  return found[found.length - 1]
}
