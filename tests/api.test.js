import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'

test('session isolation, state transitions and replay handling over HTTP', async t => {
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', VOUCH_DB: ':memory:', VOUCH_OFFICER_PASSWORD: 'test-only' }
  })
  t.after(() => server.kill())
  const [line] = await once(server.stdout, 'data')
  const port = line.toString().trim().split(' ').at(-1)
  const url = 'http://127.0.0.1:' + port

  function client(path = '/api') {
    let cookie = ''
    let policy
    return async (action, data = {}, expected = 200) => {
      const res = await fetch(url + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie },
        body: JSON.stringify({ policy, action, ...data })
      })
      if (res.headers.has('set-cookie'))
        cookie = res.headers.get('set-cookie').split(';')[0]
      const result = await res.json()
      assert.equal(res.status, expected, result.error)
      if (result.policy) policy = result.policy
      return result
    }
  }

  const first = client()
  const second = client()
  const policy = await first('load')
  assert.equal(policy.status, 'Issued')
  const document = await first('sample')
  await first('submit', { document }, 400)
  const submitted = await first('submit', { document, claimant: 'Meera Sharma' })
  assert.equal(submitted.status, 'Officer review')
  assert.equal((await second('load')).status, 'Issued')
  await first('submit', { document, claimant: 'Meera Sharma' }, 400)
  const officer = client('/desk')
  await officer('queue', {}, 401)
  await officer('login', { id: 'AR-01', password: 'incorrect' }, 401)
  await officer('login', { id: 'AR-01', password: 'test-only' })
  const queue = await officer('queue')
  assert.equal(queue.length, 1)
  assert.equal(queue[0].reference, submitted.reference)
  assert.equal(queue[0].owner, undefined)
  await second('lookup', { reference: submitted.reference }, 400)
  const decision = {
    reference: submitted.reference,
    status: submitted.status,
    signature: 'Asha Rao',
    decision: 'pay',
    reason: 'Reviewed all signed records',
    amount: 100,
    account: 'Other'
  }
  await first('review', decision, 403)
  await client('/desk')('review', decision, 401)
  const paid = await officer('review', decision)
  assert.equal(paid.receipt.total, policy.amount)
  assert.equal(paid.receipt.account, policy.account)
  await officer('review', decision, 409)
  await officer('logout')
  await officer('open', decision, 401)
  assert.equal((await first('load')).status, 'Paid')
  await first('switch', { scenario: 'recent' })
  await first('submit', { document, claimant: 'Meera Sharma' }, 400)
  const previous = await first('switch', { scenario: 'standard' })
  assert.deepEqual(previous.receipt, paid.receipt)
  assert.equal((await fetch(url + '/demo.sqlite')).status, 404)
  assert.equal((await fetch(url + '/server.js')).status, 404)
  assert.equal((await fetch(url + '/.env.officer')).status, 404)
})
