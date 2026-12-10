// One-time devnet setup for drill mode.
//   npx tsx scripts/setup-drill.ts <path to a keypair file to create or reuse>
// Creates the relayer keypair if the file does not exist, asks the devnet faucet for SOL,
// creates the DRILL mint and the pool token account, and prints the two env values.
import { createMint, getOrCreateAssociatedTokenAccount } from '@solana/spl-token'
import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js'
import bs58 from 'bs58'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

async function main() {
  const file = process.argv[2]
  if (!file) throw new Error('Pass the path of the keypair file to create or reuse.')
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const payer = saved.secret ? Keypair.fromSecretKey(bs58.decode(saved.secret)) : Keypair.generate()
  saved.secret = bs58.encode(payer.secretKey)
  saved.address = payer.publicKey.toBase58()
  writeFileSync(file, JSON.stringify(saved, null, 2))
  const conn = new Connection(process.env.SOLANA_DEVNET_RPC_URL || 'https://api.devnet.solana.com', 'confirmed')
  let balance = await conn.getBalance(payer.publicKey)
  console.log('relayer', saved.address, 'balance', balance / LAMPORTS_PER_SOL)
  if (balance < 0.5 * LAMPORTS_PER_SOL) {
    try {
      const sig = await conn.requestAirdrop(payer.publicKey, 2 * LAMPORTS_PER_SOL)
      await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash()) }, 'confirmed')
      balance = await conn.getBalance(payer.publicKey)
      console.log('airdropped, balance', balance / LAMPORTS_PER_SOL)
    } catch (e) {
      console.log('airdrop failed:', e instanceof Error ? e.message : e)
    }
  }
  if (balance < 0.05 * LAMPORTS_PER_SOL) throw new Error(`Fund ${saved.address} on devnet (https://faucet.solana.com) and run again.`)
  if (!saved.mint) {
    const mint = await createMint(conn, payer, payer.publicKey, null, 6)
    saved.mint = mint.toBase58()
    writeFileSync(file, JSON.stringify(saved, null, 2))
    await getOrCreateAssociatedTokenAccount(conn, payer, mint, payer.publicKey)
  }
  console.log('DRILL_MINT=' + saved.mint)
  console.log('DRILL_RELAYER_SECRET is in', file)
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
