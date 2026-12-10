import { handle, meta } from '../lib/http'

export default handle(async (_req, res) => {
  res.status(200).json({
    ok: true,
    drill: Boolean(process.env.DRILL_RELAYER_SECRET && process.env.DRILL_MINT),
    ...meta(),
  })
})
