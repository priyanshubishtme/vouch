import { money, interest } from './claim-core.js'

// A small supervised text classifier. Each example is an utterance for one
// intent. TF-IDF and nearest-neighbour retrieval keep responses local.
const examples = {
  coverage: [
    'what is covered', 'who is insured', 'what does my policy cover',
    'when does the cover expire', 'policy validity active dates', 'policy number'
  ],
  exclusions: [
    'what could stop payment', 'exclusions', 'reasons for rejection',
    'can my claim be denied', 'why was it rejected', 'unpaid premiums'
  ],
  card: [
    'what is a claim card', 'how do i print my card',
    'how does claim card work', 'help me', 'how to use this'
  ],
  proof: [
    'how to file a claim', 'submit certificate', 'how do i make a claim',
    'what documents do i need to upload',
    'which proof paperwork required file claim',
    'death certificate signature verification digilocker',
    'how do i start submit apply claim',
    'where can i get a certificate'
  ],
  timeline: [
    'when will i get paid',
    'how long does it take',
    'deadline', 'timeline days due date',
    'how much time to settle',
    'when is payout'
  ],
  amount: [
    'how much money will i get',
    'what is my cover amount',
    'how much is the payout',
    'sum assured benefit value'
  ],
  investigation: [
    'why is my claim under investigation',
    'what needs review field checks',
    'explain section 45 three year window',
    'what is flagged why delay',
    'what can be contested'
  ],
  privacy: [
    'what records are accessed',
    'privacy consent medical hospital data',
    'what is fetched automatically'
  ],
  bank: [
    'who is the nominee beneficiary',
    'where will the money go',
    'which bank account upi payment',
    'can i change destination',
    'who gets paid', 'who receives payment money'
  ],
  status: [
    'track my claim status progress',
    'what happens next',
    'who approves my claim',
    'what is pending',
    'has my claim been approved or declined',
    'what should i do now'
  ],
  late: [
    'what happens if payment is late',
    'how much interest overdue penalty',
    'missed deadline'
  ]
}

const stop = new Set('a an the i is it my will do does be get can to of in for are me this please'.split(' '))
function tokenize(text) {
  return [...new Set((text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(word => !stop.has(word))
    .map(word => word.replace(/s$/, '')))]
}

const corpus = Object.entries(examples).flatMap(([intent, phrases]) =>
  phrases.map(phrase => ({ intent, words: tokenize(phrase) })))
const weights = new Map()
for (const { words } of corpus) {
  for (const word of words) weights.set(word, (weights.get(word) || 0) + 1)
}
for (const [word, count] of weights) weights.set(word, Math.log(1 + corpus.length / count) ** 2)

const norm = words => Math.sqrt(words.reduce((sum, word) => sum + (weights.get(word) ?? 4), 0))

export function classify(question) {
  const text = question.toLowerCase().trim()
  if (/^(hi|hello|hey|help|namaste|good (morning|evening))[\s!,.?]*$/.test(text)) return 'hello'
  if (/\b(receipt|transaction|utr|payment id|transfer reference)\b/.test(text)) return 'receipt'
  if (/\b(reference|tracking number|claim (id|number)|vc-)\b/.test(text)) return 'reference'
  if (/\b(exclusions?|excluded|not covered|stop payment|reject\w*|denied|premiums?)\b/.test(text)) return 'exclusions'
  if (/\b(how much|amount|sum assured)\b/.test(text) && !/\b(time|interest|long)\b/.test(text)) return 'amount'
  if (/\b(covered|coverage|insured|policy number|policy id|expire\w*|validity)\b/.test(text)) return 'coverage'
  if (/\b(otp|login|sign up|signup|sign in|log in|sign-in)\b/.test(text)) return 'signin'
  if (/\b(track|status|progress|next step|what happens next)\b/.test(text)) return 'status'
  if (/\b(when|how long|how many days|deadline|due date)\b/.test(text) && !/missed|late|overdue/.test(text)) return 'timeline'
  if (/\b(nominee|beneficiary|bank account)\b/.test(text)) return 'bank'
  const query = tokenize(question)
  let best = 0.26
  let match
  for (const { intent, words } of corpus) {
    const dot = words.reduce((sum, word) => sum + (query.includes(word) ? weights.get(word) : 0), 0)
    const score = dot / (norm(query) * norm(words))
    if (score > best) {
      best = score
      match = intent
    }
  }
  return match
}

export function answer(card, question) {
  const pending = card.checks?.filter(check => check.result === 'Review').map(check => check.evidence)
  const next = {
    Issued: 'Choose Start a claim, review the death certificate and submit it.',
    Investigation: 'An officer must document the investigation before signing a decision.',
    'Officer review': 'The evidence is ready. Only the claims officer can decide.',
    Declined: 'See the signed reason in your activity log.',
    Paid: 'Your simulated transfer reference is ' + card.receipt?.transaction + '.'
  }
  const latest = card.events?.at(-1)
  const answers = {
    hello: 'Hello! I can walk you through a claim, check your cover or explain a decision. ' + next[card.status],
    signin: 'Choose Sign in and enter your username and password. New here? Select Sign up to create an account in this browser.',
    card: 'Your Claim Card connects your policy to a verified nominee and account. Open My Claim Card to check the terms or print a copy.',
    coverage: 'Policy ' + card.policy + ' covers ' + card.insured + ' for death from ' + card.sold + ' until ' + card.ends + ' (exclusive). The benefit is ' + money(card.amount) + '.',
    exclusions: card.status === 'Declined'
      ? 'The officer declined this claim. ' + latest.reason
      : 'Death outside the active cover period is excluded. Missing disclosures can trigger review. A failed signature check stops filing until a valid certificate is supplied.',
    receipt: card.receipt
      ? 'Simulated transfer ' + card.receipt.transaction + ' for ' + money(card.receipt.total) + ' to ' + card.receipt.account + '.'
      : 'There is no payment receipt for this policy. ' + next[card.status],
    reference: card.reference
      ? 'Your claim reference is ' + card.reference + '. ' + next[card.status]
      : 'A reference is created when you submit the certificate. No claim has been filed for this policy.',

    proof: 'Just one digitally signed death certificate. Start a claim to review the prepared certificate or upload its signed JSON file. Only fictional records are accepted.',
    amount: 'The insured benefit is ' + money(card.amount) + '. Payment requires officer approval.',
    timeline: card.closed ? card.status + '. ' + next[card.status] : card.due
      ? 'The ' + card.days + '-day deadline is ' + new Date(card.due).toISOString().slice(0, 10) + '. Investigation never restarts the clock.'
      : 'From filing, allow 15 days for clean claims and 45 for investigations.',
    late: 'If overdue, this demo estimates simple interest from filing at the sample bank rate plus 2 percentage points. Current estimate ' + money(interest(card)) + '.',
    investigation: pending?.length
      ? pending.join('. ') + '. Check the activity log for any officer findings.'
      : 'The insurer checks possible non-disclosure within three years and requires field investigation above ' + money(card.threshold) + '.',
    privacy: 'Policy, nomination, KYC, underwriting and bank details come from your policy. ' +
      (card.consent ? 'Hospital access was authorised for claim verification.' : 'Hospital access was withheld. Those records are skipped.'),
    bank: card.nominee + ' is the verified nominee. Payment is locked to ' + card.account + '.',
    status: card.status + '. ' + next[card.status]
  }
  return answers[classify(question)] ?? 'I can help with the certificate, status, payout amount, nominee, consent, investigations or deadlines. Try “What happens next?”'
}
