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
  if (input.signature !== base.insured || input.terms !== 'on')
    throw Error('Accept the demo terms and type the policyholder name to sign.')
  const consent = input.hospital === 'on'
  const history = [
    'Nominee KYC matched · ' + input.identity,
    'Penny-drop confirmed · ' + verified.account,
    'Hospital consent ' + (consent ? 'granted' : 'withheld') + ' · ' + base.insured,
    'Claim Card issued'
  ]
  return {
    ...base,
    policy: '214788304',
    scenario: 'custom',
    nominee: kyc.name,
    relationship: kyc.relationship,
    account: verified.account,
    consent,
    issuedBy: input.signature,
    created: now,
    events: history.map(title => ({ title, at: base.sold }))
  }
}
