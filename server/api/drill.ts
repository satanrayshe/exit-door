// Drill mode endpoints (devnet only).
//   GET  /api/drill?owner=<wallet>                     current test bag
//   POST /api/drill { action: 'start', owner }         mint the test bag
//   POST /api/drill { action: 'build', owner, memo }   exit transaction for the wallet to sign
//   POST /api/drill { action: 'send', transaction }    add the fee payer signature and send
import { PublicKey } from '@solana/web3.js'
import { bagBalance, buildDrillExit, devnet, DRILL_BAG, drillMint, relayer, sendDrillExit, startDrill } from '../lib/drill'
import { BadRequest, handle, isAddress, q } from '../lib/http'

export default handle(async (req, res) => {
  if (req.method === 'GET') {
    const owner = q(req, 'owner')
    if (!isAddress(owner)) throw new BadRequest('owner must be a Solana address')
    res.status(200).json({
      cluster: 'devnet',
      mint: drillMint().toBase58(),
      relayer: relayer().publicKey.toBase58(),
      bagSize: DRILL_BAG,
      balance: await bagBalance(devnet(), new PublicKey(owner)),
    })
    return
  }
  if (req.method !== 'POST') throw new BadRequest('GET or POST only')
  const body = (req.body ?? {}) as Record<string, unknown>
  if (body.action === 'start') {
    if (!isAddress(body.owner)) throw new BadRequest('owner must be a Solana address')
    res.status(200).json(await startDrill(new PublicKey(body.owner)))
  } else if (body.action === 'build') {
    if (!isAddress(body.owner)) throw new BadRequest('owner must be a Solana address')
    res.status(200).json(await buildDrillExit(new PublicKey(body.owner), body.memo))
  } else if (body.action === 'send') {
    if (typeof body.transaction !== 'string' || body.transaction.length > 4000) throw new BadRequest('transaction must be base64')
    try {
      res.status(200).json(await sendDrillExit(body.transaction))
    } catch (e) {
      throw new BadRequest(e instanceof Error ? e.message : 'Could not send the drill transaction')
    }
  } else {
    throw new BadRequest('Unknown action')
  }
})
