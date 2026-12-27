import { figures } from './figures.js'

const steps = [
  ['Bank & insurer', 'Verify the nominee', 'Arjun names Meera as his nominee. The bank confirms her account before the insurer issues the Claim Card.'],
  ['Family', 'File one certificate', 'Meera submits a signed death certificate. Claim Card checks the signature, name and date against the policy.'],
  ['Insurer', 'Gather the records', 'Claim Card assembles the policy, identity and bank records. Hospital records require consent. Meera receives a tracking reference.'],
  ['Investigation', 'Keep one deadline', 'The review window is 15 days for a clean claim or 45 for an investigation. Both start on the filing date.'],
  ['Claims officer', 'Sign the decision', 'Asha reviews the evidence and signs her reason for approval or decline. Only the officer can decide.'],
  ['Bank & nominee', 'Track the outcome', 'Meera sees the signed decision in Track claim. Approval adds a receipt for a simulated transfer to her verified account.']
]

const service = (action, icon, title, hint) => `
  <button data-go="${action}">
    <svg aria-hidden="true"><use href="#${icon}"/></svg>
    <span><strong>${title}</strong>${hint}</span>
  </button>`

export function access(show, card) {
  show('Claim services', `
    <div class="access">
      <h3>File & follow up</h3>
      ${card?.filed ? '' : service('start', 'file', 'File a claim', 'Review the signed certificate')}
      ${service('track', 'track', 'Track a claim', 'Search by reference or check a decision')}
      ${service('agreement', 'sign', 'Filing agreement', 'Review and save your acknowledgement')}
      <h3>Guides & answers</h3>
      ${service('documents', 'book', 'Document guide', 'What to prepare and how to submit it')}
      ${service('faq', 'help', 'Frequently asked questions', 'Cover, payment and deadlines')}
    </div>`, 'access')
}

export function documents(show) {
  show('Document guide', `
    <ol class="guide-list">
      <li><strong>Check the policy</strong><p>Confirm the insured name, cover dates and verified nominee. The insurer already holds the policy, identity and bank records.</p></li>
      <li><strong>Review the certificate</strong><p>Open File a claim. Check the name, date of death and certificate number. Use only the fictional registry record provided here.</p></li>
      <li><strong>Submit once</strong><p>Submit directly or download the signed JSON file and upload it unchanged in this browser. Photos and PDFs are not accepted. If the signature fails, download a fresh copy.</p></li>
      <li><strong>Keep your reference</strong><p>Save the VC number to follow the checks, officer decision and any simulated payment receipt.</p></li>
    </ol>
    <button class="primary" data-go="start">Continue to filing →</button>
    <button class="secondary" data-go="access">← Claim services</button>`)
}

export function faq(show) {
  const questions = [
    ['What does the card cover?', 'It records the death benefit for the active policy period. Check the dates, amount and exclusions in My Claim Card.'],
    ['Who receives the payment?', 'The verified nominee. The account checked at policy issue cannot be changed during filing.'],
    ['Can I file at a branch?', 'The proposal includes assisted filing at a branch. This concept only demonstrates the online route.'],
    ['Are hospital records required?', 'They are checked only when permission was granted at issue. The evidence list shows when this check was skipped.'],
    ['When will I have a decision?', 'This simulation allows 15 days from filing or 45 days with an investigation. The original filing date stays fixed.'],
    ['Why is a claim investigated?', 'A recent policy may need disclosure checks. Cover above ₹50 lakh triggers a field investigation in this scenario.'],
    ['Where can I see a rejection reason?', 'Open Track a claim and read the activity history to read the reason signed by the officer.'],
    ['Can I use another phone?', 'Accounts and claims stay in the browser where you created them. Clearing its site data removes them.']
  ]
  show('Frequently asked questions', `
    <div class="faq">${questions.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
    <button class="primary" data-go="ask">Ask AI →</button>
    <button class="secondary" data-go="access">← Claim services</button>`)
}

let disposeTour

export function walkthrough(show) {
  disposeTour?.()
  show('Claim walkthrough', `
    <section class="tour">
      <div class="scene"></div>
      <div class="narration" aria-live="polite"></div>
    </section>
    <div class="segments" aria-hidden="true"></div>`, 'tour')
  const dialog = document.querySelector('dialog')
  const tour = dialog.querySelector('.tour')
  const progress = dialog.querySelector('.segments')
  const duration = 7000
  dialog.style.setProperty('--scene-time', duration + 'ms')
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let current = 0
  let timer
  let remaining = duration
  let started
  function stop() {
    clearTimeout(timer)
    lifetime.abort()
    observer.disconnect()
    disposeTour = null
  }
  disposeTour = stop
  const observer = new MutationObserver(() => {
    if (!tour.isConnected) stop()
  })
  observer.observe(dialog.querySelector('article'), { childList: true })
  // Native close events are queued. A visitor may reopen the dialog first.
  dialog.addEventListener('close', () => {
    if (!dialog.open) stop()
  }, options)

  function schedule() {
    if (document.hidden) return
    started = performance.now()
    timer = setTimeout(() => {
      if (!dialog.open || !tour.isConnected) return
      if (current + 1 === steps.length) {
        stop()
        dialog.close()
        return
      }
      render(current + 1)
    }, remaining)
  }

  function render(index) {
    current = index
    remaining = duration
    const [role, title, copy] = steps[index]
    tour.dataset.step = index + 1
    tour.querySelector('.scene').innerHTML = figures[index]
    tour.querySelector('.narration').innerHTML = `
      <small>0${index + 1} / 06 · ${role}</small>
      <h3>${title}</h3>
      <p>${copy}</p>`
    progress.innerHTML = steps.map((_, i) =>
      `<i class="${i < index ? 'filled' : i === index ? 'playing-step' : ''}"></i>`
    ).join('')
    dialog.scrollTop = 0
    schedule()
  }

  document.addEventListener('visibilitychange', () => {
    progress.classList.toggle('suspended', document.hidden)
    if (document.hidden) {
      clearTimeout(timer)
      if (started !== undefined) remaining = Math.max(0, remaining - performance.now() + started)
    } else {
      schedule()
    }
  }, options)
  render(0)
}
