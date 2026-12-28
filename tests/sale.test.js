import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { plans } from '../plans.js'
import { preparePolicy } from '../issuance.js'
import { issue, file, review, certificate } from '../claims.js'
import { gatherRecords, hospitalLookup } from '../records.js'
import { answer } from '../assistant.js'

const base = issue('standard')
const sale = {
  identity: 'KY-844',
  bankId: 'SB-7512',
  terms: 'on',
  signature: base.insured
}
const custom = preparePolicy(base, sale)
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const sample = certificate(custom, privateKey)

test('issue requires verified identity, bank match and accepted terms', () => {
  assert.throws(() => preparePolicy(base, { ...sale, bankId: 'SB-4821' }), /Penny-drop/)
  assert.throws(() => preparePolicy(base, { ...sale, identity: 'unknown' }))
  assert.throws(() => preparePolicy(base, { ...sale, signature: 'someone' }))
  assert.throws(() => preparePolicy(base, { ...sale, terms: '' }))
  assert.equal(custom.account, 'SBI •• 7512')
  assert.equal(custom.nominee, 'Dev Sharma')
})

test('hospital fetch is skipped without consent', () => {
  const evidence = gatherRecords(custom, sample.proof, () => assert.fail('unexpected lookup'))
  assert.equal(evidence.at(-1)[2], 'Skipped')
  assert.throws(() => hospitalLookup(custom))
  assert.match(answer(custom, 'hospital records'), /withheld/)
})

test('consent enables a hospital lookup and mismatches require review', () => {
  const permitted = preparePolicy(base, { ...sale, hospital: 'on' })
  const evidence = gatherRecords(permitted, sample.proof, () => ({
    patient: 'Wrong name', reference: 'H-1'
  }))
  assert.equal(evidence.at(-1)[2], 'Review')
  const pending = file(permitted, sample, publicKey)
  assert.equal(pending.checks[5].result, 'Matched')
})

test('changed bank destination blocks verification and payment', () => {
  const pending = file(custom, sample, publicKey)
  const changed = { ...pending, account: 'SBI •• 4821' }
  assert.throws(() => gatherRecords(changed, sample.proof), /Bank/)
  assert.throws(() => review(changed, {
    signature: 'Asha Rao', reason: 'Reviewed', decision: 'pay'
  }), /verified/)
})

test('assistant answers for the issued nominee', () => {
  assert.match(answer(custom, 'who is the nominee'), /Dev Sharma/)
  assert.match(answer(custom, 'which account'), /7512/)
})

test('each plan verifies a named policyholder and the promised benefit', () => {
  for (const plan of plans) {
    const insured = 'Anita Roy'
    const card = preparePolicy(base, { ...sale, plan: plan.id, insured, signature: insured, hospital: 'on' })
    assert.equal(card.amount, plan.amount)
    assert.equal(Number(card.ends.slice(0, 4)) - Number(card.sold.slice(0, 4)), plan.years)
    const pending = file(card, certificate(card, privateKey), publicKey)
    assert.equal(pending.days, plan.amount > card.threshold ? 45 : 15)
    assert.equal(pending.checks[5].result, 'Matched')
  }
  assert.throws(() => preparePolicy(base, { ...sale, insured: 'Different Person' }))
  assert.throws(() => preparePolicy(base, { ...sale, plan: 'unknown' }))
})
