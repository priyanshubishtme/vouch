import { figures } from './figures.js'

const steps = [
  {
    role: 'Bank & insurer',
    title: 'Verify the account first',
    text: 'Arjun names Meera as his nominee. The insurer checks her identity and asks the bank to confirm the account holder with a small test deposit.',
    note: 'A name mismatch stops card issuance until it is resolved.'
  },
  {
    role: 'Family',
    title: 'File one certificate',
    text: 'After Arjun dies, Meera selects Start a claim. She submits a digitally signed death certificate. The system checks the signature, name and date against the policy.',
    note: 'Try the signed sample. Edited certificates fail verification.'
  },
  {
    role: 'Insurer',
    title: 'Bring the records together',
    text: 'The file includes policy coverage, nominee identity, bank verification and the medical report from policy issue. Hospital records are checked only with consent.',
    note: 'Meera receives a VC reference. Track claim shows each result and its source.'
  },
  {
    role: 'Investigation',
    title: 'Keep the original deadline',
    text: 'This demo allows 15 days for a clean claim or 45 days for an investigation, counted from filing. It flags disclosure review within three years and field checks above ₹50 lakh.',
    note: 'The demo estimates overdue interest at a sample bank rate plus two percentage points.'
  },
  {
    role: 'Claims officer',
    title: 'Review and sign',
    text: 'Asha opens the file in Officer desk. She reviews the evidence, records any investigation findings and signs her reason for approval or decline.',
    note: 'Only an officer can decide. A decline closes the file without a transfer.'
  },
  {
    role: 'Bank & nominee',
    title: 'Track the outcome',
    text: 'After approval the insurer would instruct the bank to pay the verified account. Meera can reopen Track claim with her VC reference to see the signed reason and receipt.',
    note: 'This is a simulation. The demo never transfers money.'
  }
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
    <div class="tour-controls">
      <button id="previous">← Back</button>
      <button id="pause"></button>
      <button id="forward">Next →</button>
    </div>`, 'tour')
  const dialog = document.querySelector('dialog')
  const tour = dialog.querySelector('.tour')
  const previous = dialog.querySelector('#previous')
  const forward = dialog.querySelector('#forward')
  const pause = dialog.querySelector('#pause')
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  let playing = false
  let current = 0
  let timer
  let remaining = 11500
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
    clearTimeout(timer)
    pause.textContent = playing ? 'Ⅱ Pause' : current === 5 ? '↺ Replay' : '▶ Play'
    tour.classList.toggle('playing', playing)
    if (playing) {
      started = performance.now()
      timer = setTimeout(() => render(current + 1), remaining)
    }
  }

  function render(index) {
    current = Math.min(steps.length - 1, Math.max(0, index))
    const item = steps[current]
    const last = current === steps.length - 1
    if (last) playing = false
    remaining = 11500
    tour.dataset.step = current + 1
    previous.disabled = !current
    forward.textContent = last ? 'Try demo →' : 'Next →'
    tour.querySelector('.scene').innerHTML = figures[current]
    tour.querySelector('.narration').innerHTML = `
      <small>0${current + 1} / 06 · ${item.role}</small>
      <h3>${item.title}</h3>
      <p>${item.text}</p>
      <p class="note">${item.note}</p>
      <div class="segments">${steps.map((_, i) => `<i class="${i < current || last ? 'filled' : i === current ? 'playing-step' : ''}"></i>`).join('')}</div>`
    dialog.scrollTop = 0
    schedule()
  }

  previous.onclick = () => render(current - 1)
  forward.onclick = () => {
    if (current === steps.length - 1) return access(show)
    render(current + 1)
  }
  pause.onclick = () => {
    if (playing) remaining = Math.max(0, remaining - performance.now() + started)
    playing = !playing
    if (playing && current === steps.length - 1) render(0)
    else schedule()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause.click()
  }, options)
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') render(current + 1)
    if (event.key === 'ArrowLeft') render(current - 1)
  }, options)
  render(0)
}
