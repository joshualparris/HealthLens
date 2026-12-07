import { createHash, timingSafeEqual } from 'node:crypto'

function equalSecret(a, b) {
  const digest = value => createHash('sha256').update(value, 'utf8').digest()
  return timingSafeEqual(digest(a), digest(b))
}

export function createPrivateStatusHandler({ load, env = process.env }) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Vary', 'Authorization')
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
    const secret = env.HEALTHLENS_SYNC_SECRET
    if (typeof secret !== 'string' || !secret.trim()) return res.status(503).json({ error: 'Private status unavailable' })
    const header = req.headers?.authorization ?? req.headers?.Authorization
    const match = typeof header === 'string' ? /^Bearer\s+([^\s]+)$/i.exec(header) : null
    if (!match) return res.status(401).json({ error: 'Private status requires owner authentication' })
    if (!equalSecret(match[1], secret)) return res.status(403).json({ error: 'Access denied' })
    const rawDays = req.query?.days ?? 90
    const days = Number(rawDays)
    if (Array.isArray(rawDays) || !Number.isInteger(days) || days < 1 || days > 90) return res.status(400).json({ error: 'Days must be an integer from 1 to 90' })
    try {
      return res.status(200).json(await load({ days }))
    } catch {
      return res.status(500).json({ error: 'Private status unavailable' })
    }
  }
}
