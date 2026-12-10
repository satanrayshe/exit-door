// Jupiter swap API (keyless tier). Used for the live route quote and for building the exit swap.
const JUP = process.env.JUPITER_API_URL || 'https://lite-api.jup.ag/swap/v1'
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

export type JupQuote = {
  inputMint: string
  inAmount: string
  outputMint: string
  outAmount: string
  otherAmountThreshold: string
  priceImpactPct: string
  routePlan: { swapInfo: { label: string }; percent: number }[]
}

export async function quoteToUsdc(mint: string, rawAmount: string, slippageBps = 100): Promise<JupQuote> {
  const url = `${JUP}/quote?inputMint=${mint}&outputMint=${USDC}&amount=${rawAmount}&slippageBps=${slippageBps}`
  const res = await fetch(url, { headers: { accept: 'application/json' } })
  const body = (await res.json()) as JupQuote & { error?: string }
  if (!res.ok || body.error) throw new Error(body.error || `Jupiter quote failed (${res.status})`)
  return body
}

export async function buildSwap(quote: JupQuote, owner: string): Promise<{ swapTransaction: string; lastValidBlockHeight: number }> {
  const res = await fetch(`${JUP}/swap`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: owner,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: 'high' } },
    }),
  })
  const body = (await res.json()) as { swapTransaction?: string; lastValidBlockHeight?: number; error?: string }
  if (!res.ok || !body.swapTransaction) throw new Error(body.error || `Jupiter swap build failed (${res.status})`)
  return { swapTransaction: body.swapTransaction, lastValidBlockHeight: body.lastValidBlockHeight ?? 0 }
}
