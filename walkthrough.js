import { figures } from './figures.js'

const steps = [
  ['Bank & insurer', 'Verify the nominee', 'Arjun names Meera as his nominee. The bank confirms her account before the insurer issues the Claim Card.'],
  ['Family', 'File one certificate', 'Meera submits a signed death certificate. Vouch checks the signature, name and date against the policy.'],
  ['Insurer', 'Gather the records', 'Vouch assembles the policy, identity and bank records. Hospital records require consent. Meera receives a tracking reference.'],
  ['Investigation', 'Keep one deadline', 'The demo allows 15 days for a clean claim or 45 for an investigation. Both start on the filing date.'],
  ['Claims officer', 'Sign the decision', 'Asha reviews the evidence and signs her reason for approval or decline. Only the officer can decide.'],
  ['Bank & nominee', 'Track the outcome', 'Meera sees the signed decision in Track claim. Approval adds a receipt for a simulated transfer to her verified account.']
]

export function access(show) {
  const hosted = document.documentElement.hasAttribute('data-preview')
  show('Demo access', `
    <div class="access">
      <p>Independent concept for SBI Life IdeationX 3.0. All records and payments are fictional.</p>
      <h3>01 / File as the nominee</h3>
      <p>Choose a policy below. Sign in with the sample account and use the on-screen demo code. Submit the signed sample from Start a claim and keep the VC reference.</p>
      <button class="secondary" data-go="card">Choose a policy ↗</button>
      <h3>02 / Review as the officer</h3>
      <p>${hosted
        ? 'In this browser, open the officer demo. Select a claim, record findings if required, enter a reason and sign as Asha Rao.'
        : 'Sign in as AR-01 with the password in the host’s .env.officer file. Open the claim, record any findings, enter a reason and sign as Asha Rao.'}</p>
      <a class="secondary" href="./officer.html">Officer desk ↗</a>
      <h3>03 / Check the result</h3>
      <p>Return to the customer view in the same browser. Track claim shows the signed outcome and any simulated payment.</p>
      <button class="secondary" data-go="track">Track claim ↗</button>
      <button class="primary" data-go="tour">Watch walkthrough</button>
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
