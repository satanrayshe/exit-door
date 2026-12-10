// Compares the exit estimate (from CoinGecko pool reserves) with a live Jupiter route quote.
//   npx tsx scripts/accuracy.ts [api base url]
// Uses the tokens in CoinGecko's trending Solana pools and three bag sizes each.
const API = (process.argv[2] || 'https://exit-door-api.vercel.app').replace(/\/$/, '')
const SIZES = [100, 1_000, 10_000]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function get<T>(url: string): Promise<T | null> {
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return (await res.json()) as T
    } catch {
      // retry
    }
    await sleep(1500 * (i + 1))
  }
  return null
}

type Door = {
  token: { symbol: string; priceUsd: number | null; decimals: number; liquidityUsd: number }
  size: { exitUsd: number }
}

type Row = { symbol: string; size: number; liquidity: number; estimate: number; quote: number; gapPct: number }

async function main() {
  const trending = await get<{ tokens: { mint: string; symbol: string }[] }>(`${API}/api/trending`)
  if (!trending) throw new Error('trending list unavailable')
  const rows: Row[] = []
  for (const t of trending.tokens) {
    for (const size of SIZES) {
      const door = await get<Door>(`${API}/api/door?mint=${t.mint}&usd=${size}`)
      if (!door?.token?.priceUsd) continue
      const raw = BigInt(Math.floor((size / door.token.priceUsd) * 10 ** door.token.decimals)).toString()
      await sleep(1200)
      const q = await get<{ outUsd: number | null }>(`${API}/api/quote?mint=${t.mint}&raw=${raw}`)
      if (!q?.outUsd) continue
      rows.push({
        symbol: door.token.symbol,
        size,
        liquidity: Math.round(door.token.liquidityUsd),
        estimate: Number(door.size.exitUsd.toFixed(2)),
        quote: Number(q.outUsd.toFixed(2)),
        gapPct: Number((((door.size.exitUsd - q.outUsd) / size) * 100).toFixed(2)),
      })
    }
  }
  console.table(rows)
  for (const size of SIZES) {
    const gaps = rows
      .filter((r) => r.size === size)
      .map((r) => Math.abs(r.gapPct))
      .sort((a, b) => a - b)
    if (!gaps.length) continue
    const median = gaps[Math.floor(gaps.length / 2)]
    console.log(`size $${size}: ${gaps.length} tokens, median gap ${median}% of bag value, worst ${gaps[gaps.length - 1]}%`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
