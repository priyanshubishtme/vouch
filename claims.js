import { sign, verify, randomUUID } from 'node:crypto'

const day = 86400000
const iso = date => new Date(date).toISOString().slice(0, 10)
export const money = value => '₹' + value.toLocaleString('en-IN')

export function issue(scenario, now = Date.now()) {
  const recent = scenario === 'recent'
  const large = scenario === 'large'
  const sold = new Date(now)
  sold.setUTCFullYear(sold.getUTCFullYear() - (recent ? 1 : 6))
  return {
    scenario,
    policy: recent ? '214788302' : large ? '214788303' : '214788301',
    insured: 'Arjun Sharma',
    nominee: 'Meera Sharma',
    relationship: 'Spouse',
    account: 'SBI •• 4821',
    amount: large ? 7500000 : 2500000,
    sold: iso(sold),
    ends: iso(sold.setUTCFullYear(sold.getUTCFullYear() + 20)),
    consent: !recent,
    threshold: 5000000,
    bankRate: 5.5,
    events: [{ title: 'Claim Card issued', at: iso(sold.setUTCFullYear(sold.getUTCFullYear() - 20)) }],
    status: 'Issued'
  }
}

function record(card, now) {
  return {
    registry: 'Vouch demo registry',
    number: 'DC-' + card.policy,
    name: card.insured,
    death: iso(now - day)
  }
}

export function certificate(card, key, now = Date.now()) {
  const proof = record(card, now)
  const signature = sign(null, Buffer.from(JSON.stringify(proof)), key)
  return { proof, signature: signature.toString('base64') }
}

function validate(card, document, key, now) {
  const { proof, signature } = document || {}
  if (!proof || typeof signature !== 'string' ||
      !verify(null, Buffer.from(JSON.stringify(proof)), key, Buffer.from(signature, 'base64'))) {
    throw Error('Signature could not be verified. Use the original signed demo file.')
  }
  const expected = record(card, now)
  if (proof.number !== expected.number || proof.name !== expected.name ||
      proof.death > iso(now) || proof.death < card.sold || proof.death >= card.ends) {
    throw Error('Certificate does not match this policy or coverage period.')
  }
  return proof
}

function collect(card, proof) {
  const windowEnd = new Date(card.sold)
  windowEnd.setUTCFullYear(windowEnd.getUTCFullYear() + 3)
  const contestable = proof.death < iso(windowEnd)
  const field = card.amount > card.threshold
  const checks = [
    ['Death certificate', proof.number + ' · Registry signature valid. Death recorded ' + proof.death],
    ['Coverage', 'e-Insurance account ' + card.policy + ' · Active on the date of death'],
    ['Nomination & KYC', card.nominee + ' · ' + card.relationship + ' · Identity matched at issue'],
    ['Payout destination', card.account + ' · Penny-drop match at issue'],
    ['Underwriting', 'Policy file · Medical report on record at issue'],
    ['Hospital record', card.consent
      ? 'Claims consent on file · Demo discharge register matches'
      : 'No hospital consent · Skipped without requesting records', card.consent ? 'Matched' : 'Skipped'],
    ['Section 45', 'Three-year window ends ' + iso(windowEnd) +
      (contestable ? ' · Review disclosures against underwriting records' : ' · Outside window'),
      contestable ? 'Review' : 'Clear'],
    ['Field investigation', 'Required above ' + money(card.threshold),
      field ? 'Review' : 'Clear']
  ]
  return checks.map(([rule, evidence, result = 'Matched']) => ({ rule, evidence, result }))
}

export function file(card, document, key, now = Date.now()) {
  if (card.status !== 'Issued') throw Error('Already filed.')
  const proof = validate(card, document, key, now)
  const checks = collect(card, proof)
  const investigation = checks.some(item => item.result === 'Review')
  const days = investigation ? 45 : 15
  return {
    ...card, checks, document, days,
    reference: 'VC-' + randomUUID().slice(0, 8).toUpperCase(),
    filed: now,
    due: now + days * day,
    status: investigation ? 'Investigation' : 'Officer review',
    events: [...card.events,
      { title: 'Certificate received', at: iso(now) },
      { title: investigation ? 'Investigation required' : 'Evidence assembled', at: iso(now) }]
  }
}

export function interest(card, now = Date.now()) {
  const end = card.closed ?? now
  if (!card.due || end <= card.due || card.status === 'Declined') return 0
  const elapsed = Math.floor((end - card.filed) / day)
  return Math.round(card.amount * (card.bankRate + 2) / 100 * elapsed / 365)
}

export function review(card, action, now = Date.now()) {
  const { decision, reason, signature } = action
  const investigating = card.status === 'Investigation'
  if (!investigating && card.status !== 'Officer review') throw Error('No pending review.')
  if (signature !== 'Asha Rao') throw Error('Type the demo officer name to sign.')
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.length > 400)
    throw Error('Record the reason for this action (5–400 characters).')
  if (investigating ? decision !== 'resolve' : !['pay', 'decline'].includes(decision))
    throw Error('Complete any required investigation before signing.')
  const event = {
    at: iso(now), signature, reason: reason.trim(),
    title: investigating ? 'Investigation completed' :
      decision === 'pay' ? 'Officer approved payment' : 'Officer declined claim'
  }
  const events = [...card.events, event]
  if (investigating) return { ...card, status: 'Officer review', events }
  if (decision === 'decline') return { ...card, closed: now, status: 'Declined', events }
  const receipt = {
    transaction: 'UPI-DEMO-' + randomUUID().slice(0, 8),
    account: card.account,
    total: card.amount + interest(card, now)
  }
  events.push({ title: 'Simulated UPI payment', at: iso(now) })
  return { ...card, closed: now, status: 'Paid', events, receipt }
}
