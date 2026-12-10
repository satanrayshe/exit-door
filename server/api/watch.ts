// GET /api/watch?items=<mint>:<amount>,<mint>:<amount>
// Current exit figures for a list of positions. The app's alarm check calls this.
import { priceBags } from '../lib/bags'
import { BadRequest, handle, isAddress, meta, q } from '../lib/http'

export default handle(async (req, res) => {
  const items = (q(req, 'items') || '')
    .split(',')
    .filter(Boolean)
    .map((s) => {
      const [mint, amount] = s.split(':')
      return { mint, amount: Number(amount) }
    })
  if (!items.length || items.length > 30) throw new BadRequest('items must list 1 to 30 mint:amount pairs')
  for (const i of items) {
    if (!isAddress(i.mint) || !(i.amount >= 0)) throw new BadRequest(`bad item: ${i.mint}`)
  }
  const { bags } = await priceBags(items)
  res.status(200).json({ bags, ...meta() })
}, 20)
