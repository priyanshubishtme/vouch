import { issue, interest } from './claim-core.js'
import { answer, classify } from './assistant.js'
import { preparePolicy } from './issuance.js'

export function customer(cases, input, registry, persist) {
  const { action, scenario } = input
  if (action === 'review') throw Object.assign(Error('Officer sign-in required.'), { status: 403 })
  if (action === 'lookup') {
    const match = ['standard', 'large', 'recent', 'custom'].find(key =>
      cases[key]?.reference && cases[key].reference === String(input.reference).trim().toUpperCase())
    if (!match) throw Error('No matching claim in this browser. Check your reference.')
    cases.current = match
  }
  if (action === 'switch') {
    if (!['standard', 'recent', 'large'].includes(scenario) && !(scenario === 'custom' && cases.custom))
      throw Error('Unknown policy.')
    cases.current = scenario
  }
  if (action === 'issue') {
    if (cases.custom) throw Error('A custom policy already exists in this demo.')
    cases.custom = preparePolicy(issue('standard'), input)
    cases.original = cases.custom
    cases.current = 'custom'
  }
  const name = cases.current
  let card = cases[name] ?? issue(name)
  if (!['load', 'lookup', 'switch', 'issue'].includes(action) && input.policy !== card.policy)
    throw Error('Policy changed. Reload the page.')
  switch (action) {
    case 'issue':
    case 'switch':
    case 'load':
    case 'lookup':
      break
    case 'reset':
      card = name === 'custom' ? cases.original : issue(name)
      break
    case 'sample':
      return registry.sample(card)
    case 'submit':
      card = registry.submit(card, input.document)
      break
    case 'ask': {
      const question = String(input.question).slice(0, 300)
      const intent = classify(question)
      if (input.workspace === '' && ['amount', 'bank', 'status', 'coverage', 'reference', 'receipt', 'privacy'].includes(intent)) {
        return { reply: 'Sign in to view your policy and claim details. New here? Choose Sign up to create a local account.', action: 'account' }
      }
      const action = intent === 'signin' ? 'account'
        : ['coverage', 'amount', 'bank', 'card', 'privacy'].includes(intent) ? 'card'
        : intent ? (card.filed ? 'track' : 'start') : 'access'
      return { reply: answer(card, question), action }
    }
    default:
      throw Error('Unknown action.')
  }
  cases[name] = card
  persist(cases)
  const filedClaims = ['standard', 'recent', 'large', 'custom'].flatMap(key => {
    const entry = cases[key]
    return entry?.reference ? [{ reference: entry.reference, status: entry.status, policy: entry.policy }] : []
  })
  return { ...card, interest: interest(card), hasCustom: Boolean(cases.custom), filedClaims }
}
