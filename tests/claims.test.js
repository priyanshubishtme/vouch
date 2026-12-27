import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { issue, certificate, file, interest, review } from '../claims.js'
import { answer, classify } from '../assistant.js'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const now = Date.UTC(2026, 11, 20)
const day = 86400000
const clean = issue('standard', now)
const sample = certificate(clean, privateKey, now)
const pending = file(clean, sample, publicKey, now)
const approve = { decision: 'pay', signature: 'Asha Rao', reason: 'Evidence checked' }

test('changed, invalid and unrelated proof cannot start a claim', () => {
  const copy = structuredClone(sample)
  copy.proof.death = '2026-11-10'
  assert.throws(() => file(clean, copy, publicKey, now), /Signature/)
  assert.throws(() => file(clean, {}, publicKey, now), /Signature/)
  assert.throws(() => file(issue('large', now), sample, publicKey, now), /match/)
})

test('only a signed review can release a single payment to the original account', () => {
  assert.equal(pending.days, 15)
  assert.equal(pending.receipt, undefined)
  assert.throws(() => file(pending, sample, publicKey, now))
  assert.throws(() => review(pending, { ...approve, signature: '' }))
  const result = review(pending, { ...approve, account: 'other' }, now)
  assert.equal(result.receipt.account, clean.account)
  assert.equal(result.receipt.total, clean.amount)
  assert.throws(() => review(result, approve))
})

for (const scenario of ['recent', 'large']) {
  test(scenario + ' requires findings and keeps the original deadline', () => {
    const policy = issue(scenario, now)
    const record = file(policy, certificate(policy, privateKey, now), publicKey, now)
    assert.equal(record.days, 45)
    assert.throws(() => review(record, approve))
    if (scenario === 'recent') assert.equal(record.checks[5].result, 'Skipped')
    const after = review(record, { ...approve, decision: 'resolve' }, now + day)
    assert.equal(after.due, now + 45 * day)
    const declined = review(after, { ...approve, decision: 'decline' })
    assert.equal(declined.receipt, undefined)
    assert.throws(() => review(declined, approve))
  })
}

test('late interest starts from filing after the deadline is missed', () => {
  assert.equal(interest(pending, now + 15 * day), 0)
  const paid = review(pending, approve, now + 16 * day)
  assert.equal(paid.receipt.total, clean.amount + Math.round(clean.amount * .075 * 16 / 365))
})

test('assistant matches common questions and abstains on unrelated input', () => {
  assert.equal(classify('Which documents are needed?'), 'proof')
  assert.equal(classify('What is my deadline?'), 'timeline')
  assert.equal(classify('How much will I get?'), 'amount')
  assert.equal(classify('Who receives the money?'), 'bank')
  assert.equal(classify('pizza'), undefined)
  assert.match(answer(clean, 'What is covered?'), /Arjun Sharma/)
  assert.match(answer(clean, 'What can stop payment?'), /excluded/)
  assert.match(answer(clean, 'What is my claim number?'), /No claim/)
  assert.ok(answer(pending, 'what is my reference?').includes(pending.reference))
  assert.match(answer(pending, 'Can I see the receipt?'), /no payment receipt/)
  assert.match(answer(clean, 'How do I sign in?'), /five minutes/)
})
