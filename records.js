// Fictional source records for four policies. Read independently of the
// certificate so the applicant cannot supply the verification results.
const register = {
  '214788301': { amount: 2500000, report: 'UW-101' },
  '214788302': { amount: 2500000, report: 'UW-102' },
  '214788303': { amount: 7500000, report: 'UW-103' },
  '214788304': { amount: 2500000, report: 'UW-104' }
}

const accounts = new Map([
  ['SBI •• 4821', 'Meera Sharma'],
  ['SBI •• 7512', 'Dev Sharma']
])

const nominations = new Map([
  ['Meera Sharma', { relation: 'Spouse', kyc: 'KY-721' }],
  ['Dev Sharma', { relation: 'Son', kyc: 'KY-844' }]
])

export function hospitalLookup(policy) {
  if (!policy.consent) throw Error('No consent for hospital lookup.')
  return { patient: 'Arjun Sharma', reference: 'H-' + policy.policy }
}

export function gatherRecords(card, proof, hospital = hospitalLookup) {
  const policy = register[card.policy]
  const nominee = nominations.get(card.nominee)
  if (!policy || policy.amount !== card.amount || proof.name !== 'Arjun Sharma')
    throw Error('Policy register mismatch. Contact the demo officer.')
  if (!nominee || nominee.relation !== card.relationship)
    throw Error('Nomination does not match the identity record.')
  if (accounts.get(card.account) !== card.nominee)
    throw Error('Bank verification failed. Payment is blocked.')

  const checks = [
    ['Death certificate', proof.number + ' · Registry signature valid. Death recorded ' + proof.death],
    ['Coverage', 'e-Insurance account ' + card.policy + ' · Active on the date of death'],
    ['Nomination & KYC', nominee.kyc + ' · ' + card.nominee + ' · ' + nominee.relation],
    ['Payout destination', card.account + ' · Penny-drop match at issue'],
    ['Underwriting', policy.report + ' · Medical report on record at issue']
  ]
  if (card.consent) {
    const visit = hospital(card)
    const matched = visit.patient === proof.name
    checks.push(['Hospital record', visit.reference + (matched
      ? ' · Patient name matches the death certificate'
      : ' · Patient name differs from certificate'), matched ? 'Matched' : 'Review'])
  } else {
    checks.push(['Hospital record', 'No hospital consent · No records requested', 'Skipped'])
  }
  return checks
}

export function checkDestination(card) {
  if (accounts.get(card.account) !== card.nominee)
    throw Error('Payout account is not verified for this nominee.')
}
