import test from 'node:test'
import assert from 'node:assert/strict'
import { createPrivateStatusHandler } from '../src/apiLib/private-status.js'

const secret = 'synthetic-owner-secret'
async function call({ method = 'GET', authorization, days, env = { HEALTHLENS_SYNC_SECRET: secret }, fail = false } = {}) {
  let calls = 0
  const res = { headers: {}, setHeader(k,v) { this.headers[k] = v }, status(n) { this.code = n; return this }, json(body) { this.body = body; return this } }
  const load = async ({ days }) => { calls++; if (fail) throw Error('synthetic private details'); return { days, synthetic: true } }
  await createPrivateStatusHandler({ load, env })({ method, headers: { authorization }, query: { days } }, res)
  assert.equal(res.headers['Cache-Control'], 'private, no-store')
  assert.equal(res.headers.Vary, 'Authorization')
  return { res, calls }
}
for (const [name, options, expected] of [
  ['missing bearer', {}, 401],
  ['wrong bearer', { authorization: 'Bearer wrong' }, 403],
  ['missing configuration', { env: {} }, 503],
  ['wrong method', { method: 'POST' }, 405],
  ['invalid date window', { authorization: `Bearer ${secret}`, days: '100' }, 400],
  ['array query rejected', { authorization: `Bearer ${secret}`, days: ['30'] }, 400],
  ['malformed bearer', { authorization: `Bearer ${secret} extra` }, 401],
]) test(name, async () => { const { res, calls } = await call(options); assert.equal(res.code, expected); assert.equal(calls, 0) })
test('authorised request', async () => { const { res, calls } = await call({ authorization: `Bearer ${secret}`, days: '30' }); assert.equal(res.code, 200); assert.deepEqual(res.body, { days: 30, synthetic: true }); assert.equal(calls, 1) })
test('upstream errors never reveal private details', async () => { const { res, calls } = await call({ authorization: `Bearer ${secret}`, fail: true }); assert.equal(res.code, 500); assert.equal(res.body.error, 'Private status unavailable'); assert.equal(calls, 1) })
