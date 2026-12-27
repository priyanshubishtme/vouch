import { figures } from './figures.js'

const steps = [
  ['Bank & insurer', 'Verify the nominee', 'Arjun names Meera as his nominee. The bank confirms her account before the insurer issues the Claim Card.'],
  ['Family', 'File one certificate', 'Meera submits a signed death certificate. Vouch checks the signature, name and date against the policy.'],
  ['Insurer', 'Gather the records', 'Vouch assembles the policy, identity and bank records. Hospital records require consent. Meera receives a tracking reference.'],
  ['Investigation', 'Keep one deadline', 'The review window is 15 days for a clean claim or 45 for an investigation. Both start on the filing date.'],
  ['Claims officer', 'Sign the decision', 'Asha reviews the evidence and signs her reason for approval or decline. Only the officer can decide.'],
  ['Bank & nominee', 'Track the outcome', 'Meera sees the signed decision in Track claim. Approval adds a receipt for a simulated transfer to her verified account.']
]

export function access(show, card) {
  show('Claim services', `
    <div class="access">
      <p>Choose what you’d like to do.</p>
      <button data-go="card"><strong>My Claim Card</strong>Check cover, nominee and policy terms</button>
      <button data-go="start">${card?.filed
        ? '<strong>Resume my claim</strong>See the latest activity and next step'
        : '<strong>File a claim</strong>Review and submit a signed certificate'}</button>
      <button data-go="track"><strong>Track a claim</strong>Find a reference, decision or receipt</button>
      <a href="./officer.html"><strong>Officer desk</strong>Sign in to review evidence and sign a decision</a>
      <button data-go="tour"><strong>Watch walkthrough</strong>Follow a claim from issue to payment</button>
    </div>`, 'access')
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
