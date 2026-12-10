// Minimal JSON-RPC reads against Solana mainnet. Only public data, no keys.

const MAINNET = (process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
export const WSOL = 'So11111111111111111111111111111111111111112'

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  let lastError: unknown
  for (const url of MAINNET) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        })
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 500))
          continue
        }
        const body = (await res.json()) as { result?: T; error?: { message: string } }
        if (body.error) throw new Error(body.error.message)
        return body.result as T
      } catch (e) {
        lastError = e
      }
    }
  }
  throw new Error(`Solana RPC failed: ${lastError instanceof Error ? lastError.message : 'rate limited'}`)
}

export type Holding = { mint: string; amount: number; decimals: number; raw: string }

type ParsedAccounts = {
  value: {
    account: {
      data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null } } } }
    }
  }[]
}

// SOL plus every fungible token the wallet holds. NFTs (0 decimals, 1 unit) are skipped.
export async function getHoldings(owner: string): Promise<Holding[]> {
  const [balance, legacy, t22] = await Promise.all([
    rpc<{ value: number }>('getBalance', [owner]),
    rpc<ParsedAccounts>('getTokenAccountsByOwner', [owner, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }]),
    rpc<ParsedAccounts>('getTokenAccountsByOwner', [owner, { programId: TOKEN_2022_PROGRAM }, { encoding: 'jsonParsed' }]),
  ])
  const byMint = new Map<string, { raw: bigint; decimals: number }>()
  byMint.set(WSOL, { raw: BigInt(balance.value), decimals: 9 })
  for (const { account } of [...legacy.value, ...t22.value]) {
    const info = account.data.parsed.info
    const raw = BigInt(info.tokenAmount.amount)
    if (raw === 0n) continue
    if (info.tokenAmount.decimals === 0 && raw <= 1n) continue
    const prev = byMint.get(info.mint)
    byMint.set(info.mint, { raw: (prev?.raw ?? 0n) + raw, decimals: info.tokenAmount.decimals })
  }
  const out: Holding[] = []
  for (const [mint, { raw, decimals }] of byMint) {
    if (raw === 0n) continue
    out.push({ mint, raw: raw.toString(), decimals, amount: Number(raw) / 10 ** decimals })
  }
  return out
}
