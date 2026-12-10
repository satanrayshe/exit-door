// Drill mode: a rehearsal of the exit on devnet.
//
// The relayer is a devnet-only keypair. It mints a test bag of DRILL tokens to the user's wallet
// and pays the fee of the exit transaction, so a wallet with no SOL can still run the full
// connect-and-sign path. The only thing the user signs is a transfer of their own test tokens.
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  createTransferCheckedInstruction,
  decodeTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token'
import { Connection, Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js'
import bs58 from 'bs58'

export const DRILL_DECIMALS = 6
export const DRILL_BAG = 1_000
const BAG_RAW = BigInt(DRILL_BAG) * 10n ** BigInt(DRILL_DECIMALS)
export const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')

export function devnet(): Connection {
  return new Connection(process.env.SOLANA_DEVNET_RPC_URL || 'https://api.devnet.solana.com', 'confirmed')
}

export function relayer(): Keypair {
  const secret = (process.env.DRILL_RELAYER_SECRET || '').trim()
  if (!secret) throw new Error('Drill mode is not configured on this server (DRILL_RELAYER_SECRET is missing).')
  return Keypair.fromSecretKey(bs58.decode(secret))
}

export function drillMint(): PublicKey {
  const mint = (process.env.DRILL_MINT || '').trim()
  if (!mint) throw new Error('Drill mode is not configured on this server (DRILL_MINT is missing).')
  return new PublicKey(mint)
}

export async function bagBalance(conn: Connection, owner: PublicKey): Promise<number> {
  const ata = getAssociatedTokenAddressSync(drillMint(), owner, true)
  try {
    const bal = await conn.getTokenAccountBalance(ata)
    return Number(bal.value.amount) / 10 ** DRILL_DECIMALS
  } catch {
    return 0
  }
}

async function sendAndConfirm(conn: Connection, tx: Transaction): Promise<string> {
  const signature = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 5 })
  const latest = await conn.getLatestBlockhash()
  await conn.confirmTransaction({ signature, ...latest }, 'confirmed')
  return signature
}

// Tops the wallet's test bag up to DRILL_BAG tokens.
export async function startDrill(owner: PublicKey): Promise<{ signature: string | null; balance: number }> {
  const conn = devnet()
  const payer = relayer()
  const mint = drillMint()
  const current = await bagBalance(conn, owner)
  const missing = BAG_RAW - BigInt(Math.round(current * 10 ** DRILL_DECIMALS))
  if (missing <= 0n) return { signature: null, balance: current }
  const ata = getAssociatedTokenAddressSync(mint, owner, true)
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, ata, owner, mint),
    createMintToInstruction(mint, ata, payer.publicKey, missing),
  )
  tx.feePayer = payer.publicKey
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash
  tx.sign(payer)
  const signature = await sendAndConfirm(conn, tx)
  return { signature, balance: DRILL_BAG }
}

function cleanMemo(memo: unknown): string {
  const s = typeof memo === 'string' ? memo : ''
  return (s.replace(/[^\x20-\x7E]/g, '').slice(0, 140) || 'Exit Door drill').trim()
}

// Builds the exit transaction: the wallet's whole test bag goes back to the drill pool.
// Fee payer is the relayer; the wallet signs as the owner of the tokens.
export async function buildDrillExit(owner: PublicKey, memo: unknown): Promise<{ transaction: string; amount: number }> {
  const conn = devnet()
  const payer = relayer()
  const mint = drillMint()
  const balance = await bagBalance(conn, owner)
  if (!(balance > 0)) throw new Error('This wallet has no drill bag yet. Start the drill first.')
  const raw = BigInt(Math.round(balance * 10 ** DRILL_DECIMALS))
  const from = getAssociatedTokenAddressSync(mint, owner, true)
  const pool = getAssociatedTokenAddressSync(mint, payer.publicKey)
  const tx = new Transaction().add(
    createTransferCheckedInstruction(from, mint, pool, owner, raw, DRILL_DECIMALS),
    new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(cleanMemo(memo), 'utf8') }),
  )
  tx.feePayer = payer.publicKey
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash
  tx.partialSign(payer)
  return { transaction: tx.serialize({ requireAllSignatures: false }).toString('base64'), amount: balance }
}

// Checks that a transaction returned by the wallet is exactly the drill exit this server builds,
// then adds the fee payer signature and sends it.
export function checkDrillExit(tx: Transaction, payer: PublicKey, mint: PublicKey): PublicKey {
  if (!tx.feePayer?.equals(payer)) throw new Error('Unexpected fee payer.')
  if (tx.instructions.length !== 2) throw new Error('Unexpected instructions.')
  const [transfer, memo] = tx.instructions
  if (!transfer.programId.equals(TOKEN_PROGRAM_ID) || !memo.programId.equals(MEMO_PROGRAM) || memo.keys.length !== 0) {
    throw new Error('Unexpected programs.')
  }
  const decoded = decodeTransferCheckedInstruction(transfer)
  const owner = decoded.keys.owner.pubkey
  const pool = getAssociatedTokenAddressSync(mint, payer)
  if (owner.equals(payer)) throw new Error('The relayer cannot be the token owner.')
  if (!decoded.keys.mint.pubkey.equals(mint)) throw new Error('Unexpected mint.')
  if (!decoded.keys.destination.pubkey.equals(pool)) throw new Error('Unexpected destination.')
  if (!decoded.keys.source.pubkey.equals(getAssociatedTokenAddressSync(mint, owner, true))) throw new Error('Unexpected source.')
  const ownerSig = tx.signatures.find((s) => s.publicKey.equals(owner))
  if (!ownerSig?.signature) throw new Error('The wallet signature is missing.')
  return owner
}

export async function sendDrillExit(base64: string): Promise<{ signature: string; owner: string }> {
  const conn = devnet()
  const payer = relayer()
  const tx = Transaction.from(Buffer.from(base64, 'base64'))
  const owner = checkDrillExit(tx, payer.publicKey, drillMint())
  tx.partialSign(payer)
  if (!tx.verifySignatures()) throw new Error('The wallet signature does not match this transaction.')
  const signature = await sendAndConfirm(conn, tx)
  return { signature, owner: owner.toBase58() }
}
