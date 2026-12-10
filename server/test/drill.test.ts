import test from 'node:test'
import assert from 'node:assert/strict'
import { createTransferCheckedInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'
import { Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js'
import { checkDrillExit, MEMO_PROGRAM } from '../lib/drill'

const payer = Keypair.generate()
const user = Keypair.generate()
const mint = Keypair.generate().publicKey
const BLOCKHASH = '11111111111111111111111111111111'

const memo = () => new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from('Exit Door drill') })

function exitTx(opts: { owner?: Keypair; destination?: PublicKey; extra?: TransactionInstruction; sign?: boolean } = {}) {
  const owner = opts.owner ?? user
  const from = getAssociatedTokenAddressSync(mint, owner.publicKey, true)
  const to = opts.destination ?? getAssociatedTokenAddressSync(mint, payer.publicKey)
  const tx = new Transaction().add(createTransferCheckedInstruction(from, mint, to, owner.publicKey, 1_000_000_000n, 6), memo())
  if (opts.extra) tx.add(opts.extra)
  tx.feePayer = payer.publicKey
  tx.recentBlockhash = BLOCKHASH
  if (opts.sign !== false) tx.partialSign(owner)
  // Round-trip through the wire format, as the transaction does between wallet and server.
  return Transaction.from(tx.serialize({ requireAllSignatures: false }))
}

test('accepts the drill exit signed by the wallet', () => {
  const owner = checkDrillExit(exitTx(), payer.publicKey, mint)
  assert.equal(owner.toBase58(), user.publicKey.toBase58())
})

test('rejects a transfer to any account other than the drill pool', () => {
  const elsewhere = getAssociatedTokenAddressSync(mint, Keypair.generate().publicKey)
  assert.throws(() => checkDrillExit(exitTx({ destination: elsewhere }), payer.publicKey, mint), /destination/)
})

test('rejects a transaction that spends the relayer own tokens', () => {
  const tx = exitTx({ owner: payer, destination: getAssociatedTokenAddressSync(mint, user.publicKey), sign: false })
  assert.throws(() => checkDrillExit(tx, payer.publicKey, mint))
})

test('rejects extra instructions', () => {
  const drain = SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: user.publicKey, lamports: 1_000_000 })
  assert.throws(() => checkDrillExit(exitTx({ extra: drain }), payer.publicKey, mint), /instructions/)
})

test('rejects a transaction the wallet has not signed', () => {
  assert.throws(() => checkDrillExit(exitTx({ sign: false }), payer.publicKey, mint), /signature/)
})

test('rejects another mint', () => {
  assert.throws(() => checkDrillExit(exitTx(), payer.publicKey, Keypair.generate().publicKey))
})
