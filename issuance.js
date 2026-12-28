import { plans, validName } from './plans.js'

// Isolated fixtures stand in for independent providers at the point of sale.
const identities = {
  'KY-721': { name: 'Meera Sharma', relationship: 'Spouse' },
  'KY-844': { name: 'Dev Sharma', relationship: 'Son' }
}

const bank = {
  'SB-4821': { name: 'Meera Sharma', account: 'SBI •• 4821' },
  'SB-7512': { name: 'Dev Sharma', account: 'SBI •• 7512' }
}

export function preparePolicy(base, input, now = Date.now()) {
  if (!Object.hasOwn(identities, input.identity) || !Object.hasOwn(bank, input.bankId))
    throw Error('Choose a valid demo nominee and account.')
  const kyc = identities[input.identity]
  const verified = bank[input.bankId]
  if (kyc.name !== verified.name)
    throw Error('Penny-drop failed. The bank account holder does not match the nominee.')
  const plan = plans.find(item => item.id === (input.plan ?? 'custom'))
  if (!plan) throw Error('Choose a listed plan.')
  const insured = input.insured === undefined ? base.insured : String(input.insured).trim()
  if (!validName(insured)) throw Error('Enter the policyholder’s full name.')
  if (input.signature?.trim() !== insured || input.terms !== 'on')
    throw Error('Accept the demo terms and type the policyholder name to sign.')
  const consent = input.hospital === 'on'
  const history = [
    'Nominee KYC matched · ' + input.identity,
    'Penny-drop confirmed · ' + verified.account,
    'Hospital consent ' + (consent ? 'granted' : 'withheld') + ' · ' + insured,
    'Claim Card issued'
  ]
  return {
    ...base,
    insured,
    policy: plan.policy,
    scenario: plan.id,
    amount: plan.amount,
    ends: String(Number(base.sold.slice(0, 4)) + plan.years) + base.sold.slice(4),
    nominee: kyc.name,
    relationship: kyc.relationship,
    account: verified.account,
    consent,
    issuedBy: insured,
    created: now,
    events: history.map(title => ({ title, at: base.sold }))
  }
}
