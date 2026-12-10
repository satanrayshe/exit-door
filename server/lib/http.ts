import type { VercelRequest, VercelResponse } from '@vercel/node'
import { PublicKey } from '@solana/web3.js'
import { cgSource, UpstreamError } from './cg'

export const ATTRIBUTION = {
  text: 'Data by CoinGecko API',
  url: 'https://www.coingecko.com/en/api/?utm_source=exit-door&utm_medium=referral',
}

export function meta() {
  return { source: cgSource, attribution: ATTRIBUTION, at: new Date().toISOString() }
}

export function isAddress(s: unknown): s is string {
  if (typeof s !== 'string' || s.length < 32 || s.length > 44) return false
  try {
    new PublicKey(s)
    return true
  } catch {
    return false
  }
}

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void>

export function handle(fn: Handler, cacheSeconds = 0): Handler {
  return async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }
    try {
      if (cacheSeconds > 0 && req.method === 'GET') {
        res.setHeader('Cache-Control', `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 4}`)
      } else {
        res.setHeader('Cache-Control', 'no-store')
      }
      await fn(req, res)
    } catch (e) {
      res.setHeader('Cache-Control', 'no-store')
      if (e instanceof BadRequest) {
        res.status(400).json({ error: e.message })
      } else if (e instanceof UpstreamError) {
        res.status(e.status === 429 ? 429 : 502).json({
          error: e.status === 429 ? 'CoinGecko API rate limit reached. Try again in a minute.' : e.message,
        })
      } else {
        console.error(e)
        res.status(500).json({ error: e instanceof Error ? e.message : 'Unexpected error' })
      }
    }
  }
}

export class BadRequest extends Error {}

export function q(req: VercelRequest, name: string): string | undefined {
  const v = req.query[name]
  return Array.isArray(v) ? v[0] : v
}

export const num = (v: string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}
