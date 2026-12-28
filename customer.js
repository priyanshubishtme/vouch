import { issue, interest } from './claim-core.js'
import { answer, classify } from './assistant.js'
import { plans, scenarios, validName } from './plans.js'
import { preparePolicy } from './issuance.js'

export function customer(cases, input, registry, persist) {
  const { action, scenario } = input
  if (action === 'review') throw Object.assign(Error('Officer sign-in required.'), { status: 403 })
  if (action === 'lookup') {
    const match = scenarios.find(key =>
      cases[key]?.reference && cases[key].reference === String(input.reference).trim().toUpperCase())
    if (!match) throw Error('No matching claim in this browser. Check your reference.')
    cases.current = match
  }
  if (action === 'switch') {
    if (!['standard', 'recent', 'large'].includes(scenario) && !(scenarios.includes(scenario) && cases[scenario]))
      throw Error('Unknown policy.')
    cases.current = scenario
  }
  if (action === 'issue') {
    const issued = preparePolicy(issue('standard'), input)
    if (cases[issued.scenario]) throw Error('You already have this plan. Open it from your dashboard.')
    cases[issued.scenario] = issued
    cases.originals ??= {}
    cases.originals[issued.scenario] = issued
    cases.current = issued.scenario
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
      card = cases.originals?.[name] ?? (name === 'custom' ? cases.original : issue(name))
      break
    case 'sample':
      return registry.sample(card)
    case 'submit':
      if (!validName(input.claimant)) throw Error('Enter the full name of the person filing.')
      card = { ...registry.submit(card, input.document), claimant: input.claimant }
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
  const filedClaims = scenarios.flatMap(key => {
    const entry = cases[key]
    return entry?.reference ? [{ reference: entry.reference, status: entry.status, policy: entry.policy }] : []
  })
  const purchased = plans.filter(plan => cases[plan.id]).map(plan => ({
    ...plan, status: cases[plan.id].status
  }))
  return { ...card, interest: interest(card), purchased, filedClaims }
}
