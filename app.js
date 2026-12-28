import { walkthrough, access, documents, faq } from './walkthrough.js'
import { customerLogin, profile, signedIn, owner } from './account.js'
import { assistant, query, silence } from './assistant-ui.js'
import { validName } from './plans.js'
import { saleForm, printCard, comparePlans } from './sale.js'

const $ = selector => document.querySelector(selector)
const modal = $('dialog')
const content = $('dialog article')
const alertBox = $('[role=alert]')
const money = n => '₹' + n.toLocaleString('en-IN')
const date = n => new Date(n).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const row = (label, value) => `<div class="row"><span>${label}</span><strong>${value}</strong></div>`
const button = (action, title, type = 'primary') => `<button class="${type}" data-go="${action}">${title}</button>`
const link = (action, title) => button(action, title, 'secondary')
let card
let busy = false


async function api(action, data = {}) {
  data = { ...data, workspace: owner() }
  if (document.documentElement.hasAttribute('data-preview')) {
    const { previewCustomer } = await import('./pages.js')
    return previewCustomer({ action, policy: card?.policy, ...data })
  }
  const response = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, policy: card?.policy, ...data })
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}

function show(title, html, view = 'standard') {
  silence()
  modal.dataset.view = view
  $('#back-account').hidden = !signedIn() || ['account', 'tour', 'assistant'].includes(view)
  content.innerHTML = `<h2 id="title">${title}</h2>` + html
  if (!modal.open) modal.showModal()
  $('#title').tabIndex = -1
  $('#title').focus({ preventScroll: true })
  modal.scrollTop = 0
}

function summary() {
  const plan = card.purchased.find(item => item.id === card.scenario)
  return `<section class="ticket cover-card">
    <div class="ticket-head">
      <small>Life cover · ${card.policy}</small>
      <span class="gold-chip" aria-hidden="true"></span>
    </div>
    <h3>${money(card.amount)}</h3>
    ${plan ? `<div>${plan.name} · ${plan.years} years · ${money(plan.premium)}/month</div>` : ''}
    <div class="period">${date(card.sold)} – ${date(card.ends)}</div>
    ${row('Insured', card.insured)}
    ${row('Nominee', card.nominee)}
    ${row('Verified account', card.account)}
    ${row('Status', card.status)}
  </section>`
}

function openCard() {
  show('My Claim Card', `
    <label class="policy-select">Select policy
      <select id="scenario">
        <option value="standard">Standard · 214788301</option>
        <option value="recent">Recent · 214788302</option>
        <option value="large">High value · 214788303</option>
        ${card.purchased.map(plan => `<option value="${plan.id}">${plan.name} · ${plan.policy}</option>`).join('')}
      </select>
    </label>
    ${summary()}
    <details class="policy-terms">
      <summary>Coverage, exclusions &amp; deadlines</summary>
      <h3>What’s covered?</h3>
      <p>Life cover pays the full benefit after death from illness or accident. Hospital bills, disability and survival to maturity are excluded.</p>
      <p>Death during active cover from ${date(card.sold)} until ${date(card.ends)}. The verified nominee receives the benefit after officer approval.</p>
      <h3>What could stop payment?</h3>
      <p>Death outside the coverage period is excluded. Unpaid premiums, missing disclosures or a listed exclusion can affect a real policy. This demo checks the coverage dates and flags possible non-disclosure within three years.</p>
      <h3>When is a decision due?</h3>
      <p>The decision is due 15 days from filing, or 45 days with investigation. A field check applies above ${money(card.threshold)}. Late interest is estimated from filing at the illustrative bank rate of ${card.bankRate}% plus two percentage points.</p>
      <h3>Verified at issue</h3>
      ${row('Nominee relation', card.relationship)}
      ${row('Penny-drop verification', 'Matched')}
      ${row('e-Insurance account', card.policy)}
      <p>Hospital consent for verifying this claim was ${card.consent ? 'granted' : 'withheld'} at issue. The verified payout account cannot be edited here.</p>
    </details>
    ${card.filed ? button('track', 'Track claim') + link('confirm', 'Reset claim') : button('start', 'Start a claim')}
    ${link('print', 'Print card')}
    ${link('plans', 'Compare plans')}`, 'policy')
  $('#scenario').value = card.scenario
}

let signedCertificate
const draftNames = new Map()
async function start() {
  if (card.filed) return track()
  const source = await api('sample')
  signedCertificate = source
  show('Start a claim', `
    <p>Review this fictional registry record for policy ${card.policy}. Submitting it starts the claim review.</p>
    <div class="ticket certificate">
      <div class="ticket-head"><small>Civil registry</small><span class="serial-bars"></span></div>
      <h3>Death certificate</h3>
      ${row('Insured', escape(source.proof.name))}
      ${row('Date of death', date(source.proof.death))}
      ${row('Certificate ID', escape(source.proof.number))}
      <div class="seal">
        <svg viewBox="0 0 38 38" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="19" cy="19" r="16"/><path d="M11 19l6 6 11-12"/>
        </svg>
        Digitally signed
      </div>
      ${link('download', 'Download certificate ↓')}
    </div>
    <details class="preflight">
      <summary>What will Claim Card check?</summary>
      <p>The registry signature, name and date are checked against the policy. The insurer also checks the nomination and account set at issue.</p>
      ${row('Nominee', card.nominee)}
      ${row('Verified account', card.account)}
      ${row('Hospital records', card.consent ? 'Consent granted' : 'No access')}
    </details>
    <label>Full name of the person filing
      <input id="claimant" maxlength="64" required autocomplete="off" placeholder="Use a fictional full name">
    </label>
    <p>This name appears on the claim. Payment still goes to the verified nominee.</p>
    ${link('agreement', 'Review filing agreement')}
    ${button('submit', 'Submit certificate →')}
    <label class="upload">↑ Upload and submit a signed file (.json)<input type="file" accept=".json" id="upload"></label>
    ${link('card', 'View terms or change policy')}`)
  $('#claimant').value = draftNames.get(card.policy) || ''
  $('#claimant').oninput = event => draftNames.set(card.policy, event.target.value)
}

function agreement() {
  const key = 'claimcard:agreement:' + sessionStorage.getItem('claimcard:name') + ':' + card.policy
  const saved = localStorage.getItem(key)
  show('Filing agreement', `
    <small>Policy ${card.policy}</small>
    <h3>${card.nominee} · Nominee</h3>
    <p>I have checked the policy and will submit an unaltered certificate for ${card.insured}. I understand that the officer reviews the evidence and records the decision.</p>
    <p>The verified account is ${card.account}. Hospital record access is ${card.consent ? 'authorised' : 'withheld'}. This acknowledgement does not change consent, file a claim or approve a payment.</p>
    <p>Optional practice acknowledgement only. No legal signature is collected.</p>
    ${saved
      ? '<p class="identity">Acknowledged on ' + date(saved) + '</p>'
      : '<label class="choice"><input id="agree" type="checkbox"> I have reviewed these details.</label><button id="save-agreement" class="primary" disabled>Save acknowledgement</button>'}
    <button data-go="start" class="secondary">← Return to filing</button>`)
  if (!saved) {
    $('#agree').onchange = e => { $('#save-agreement').disabled = !e.target.checked }
    $('#save-agreement').onclick = () => {
      localStorage.setItem(key, new Date().toISOString())
      agreement()
    }
  }
}

function activity() {
  return `<section>
    <h3>Activity</h3>
    <ol class="log">
      ${card.events.slice().reverse().map(event => `
        <li>
          <time datetime="${event.at}">${date(event.at)}</time>
          <div>
            <strong>${event.title}</strong>
            ${event.reason ? '<p>' + escape(event.reason) + ' — ' + event.signature + '</p>' : ''}
          </div>
        </li>`).join('')}
    </ol>
  </section>`
}

function checks() {
  return `<section class="checks">
    <h3>Evidence at filing</h3>
    ${card.checks.map(check => `
      <details ${['Skipped', 'Review'].includes(check.result) ? 'open' : ''}>
        <summary>
          <span>${check.rule}</span>
          <small>${check.result}</small>
        </summary>
        <p>${check.evidence}</p>
      </details>`).join('')}
  </section>`
}

function receipt() {
  if (!card.receipt) return ''
  return `<div class="receipt">
    <small>Simulated UPI transfer</small>
    <h3>${money(card.receipt.total)}</h3>
    <div>${card.receipt.transaction} → ${card.receipt.account}</div>
  </div>`
}

function progress() {
  const labels = ['Filed', 'Checks', 'Officer', 'Decision']
  const step = card.closed ? 4 : card.status === 'Investigation' ? 2 : 3
  return `<ol class="progress" aria-label="Claim progress">
    ${labels.map((label, i) => `
      <li class="${i < step ? 'marked' : ''}" ${i === step - 1 ? 'aria-current="step"' : ''}>
        ${label}
      </li>`).join('')}
  </ol>`
}

function lookup() {
  return `<details class="lookup" ${card.filed ? '' : 'open'}>
    <summary>Check claim status</summary>
    <p>Use the VC number you received when filing in this browser.</p>
    <form id="lookup">
      <input name="reference" aria-label="Claim reference" placeholder="VC-XXXXXXXX" maxlength="16" required>
      <button class="primary">Find →</button>
    </form>
    ${card.filedClaims.filter(item => item.reference !== card.reference).map(item => `
      <button class="other" data-reference="${item.reference}">
        <span>${item.reference} · ${item.policy}</span><strong>${item.status} ↗</strong>
      </button>`).join('')}
  </details>`
}

function track() {
  if (!card.filed) {
    return show('Track claim', `
      <p>No claim has been filed for policy ${card.policy}.</p>
      ${lookup()}
      ${button('start', 'Start a claim')}
      ${link('card', 'Change policy')}`, 'tracker')
  }
  const explanation = {
    Investigation: 'An officer is investigating the flagged checks below. Your original filing date still applies.',
    'Officer review': 'The evidence is ready. An officer will review it and sign a decision. No action is needed from you.',
    Paid: 'The officer approved your claim. Your simulated payment details are below.',
    Declined: 'The officer declined your claim. You can read the signed reason in Activity.'
  }
  show('Track claim', `
    <div class="ticket-head">
      <strong id="reference">${card.reference}</strong>
      <button data-go="refresh" aria-label="Refresh status">↻ Refresh</button>
    </div>
    ${progress()}
    <div class="next">
      <strong>${card.status}</strong>
      <p>${explanation[card.status]}</p>
    </div>
    ${receipt()}
    ${row('Filed by', escape(card.claimant || card.nominee))}
    ${row('Filed', date(card.filed))}
    ${row(card.days + '-day deadline', date(card.due))}
    ${row('Estimated late interest', money(card.interest))}
    ${!card.closed ? link('access', 'Help centre') : ''}
    ${activity()}
    ${checks()}
    ${lookup()}
    ${link('card', 'My Claim Card')} ${link('ask', 'Ask AI')}`, 'tracker')
}

function update(result) {
  card = result
  $('#start').textContent = signedIn() && card.filed ? 'View my claim' : 'Start a claim'
  $('#message').innerHTML = signedIn() && card.filed ? 'Claim update<br>' + card.status : 'I’m your<br>Claim Card!'
}

async function refreshTracking() {
  if (busy || document.hidden || !modal.open || modal.dataset.view !== 'tracker' || !card?.reference || card.closed) return
  const before = card
  try {
    const next = await api('load')
    if (busy || !modal.open || modal.dataset.view !== 'tracker' || card !== before) return
    if (before.status !== next.status || before.reference !== next.reference) {
      update(next)
      track()
    }
  } catch {
    alertBox.textContent = 'Updates paused. Use Refresh to retry.'
  }
}
setInterval(refreshTracking, 7000)
document.addEventListener('visibilitychange', refreshTracking)
modal.addEventListener('close', silence)

async function go(action, data) {
  if (['start', 'track', 'account', 'card', 'agreement', 'sale'].includes(action) && !signedIn()) {
    return customerLogin(show, () => run(async () => {
      update(await api('load'))
      return go(action, data)
    }), action)
  }
  switch (action) {
    case 'account':
      update(await api('load'))
      return profile(show, card)
    case 'tour': return walkthrough(show)
    case 'access': return access(show)
    case 'documents': return documents(show)
    case 'faq': return faq(show)
    case 'agreement': return agreement()
    case 'plans':
      update(await api('load'))
      return show('Compare life insurance', comparePlans(card), 'plans')
    case 'sale':
      if (card.purchased.some(item => item.id === data)) return go('switch', { scenario: data })
      return show('Issue a Claim Card', saleForm(data))
    case 'print': return printCard()
    case 'card': return openCard()
    case 'start': return start()
    case 'track':
    case 'refresh':
      update(await api('load'))
      return track()
    case 'ask':
      update(await api('load'))
      return assistant(card, show)
    case 'confirm':
      return show('Reset claim?', '<p>Clear this policy’s claim and activity in this browser?</p>' +
        button('reset', 'Reset claim') + link('card', 'Cancel'))
    case 'download': {
      const blob = new Blob([JSON.stringify(signedCertificate)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'certificate-' + card.policy + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      return
    }
    case 'submit':
      const claimant = $('#claimant').value.trim()
      if (!validName(claimant)) {
        $('#claimant').focus()
        throw Error('Enter your full name before submitting a certificate.')
      }
      data = { document: data ?? signedCertificate, claimant }
  }
  update(await api(action, data))
  if (['switch', 'reset', 'issue'].includes(action)) openCard()
  if (action === 'lookup' || action === 'submit') track()
}

async function run(task) {
  if (busy) return
  busy = true
  modal.setAttribute('aria-busy', 'true')
  const active = document.activeElement
  if (active instanceof HTMLButtonElement && active.closest('article')) {
    active.disabled = true
  }
  alertBox.textContent = ''
  try {
    if (!card) await initial
    await task()
  } catch (error) {
    if (!modal.open) show('Unable to continue', '<p>Check the server and try again.</p>')
    alertBox.textContent = error.message
    alertBox.scrollIntoView({ block: 'nearest' })
  } finally {
    busy = false
    modal.removeAttribute('aria-busy')
    if (active instanceof HTMLButtonElement) active.disabled = false
  }
}

document.addEventListener('click', event => {
  const target = event.target.closest('button')
  if (target?.dataset.plan) return run(() => go('sale', target.dataset.plan))
  if (target?.dataset.question) return run(() => query(target.dataset.question, card, api))
  if (target?.dataset.reference) return run(() => go('lookup', { reference: target.dataset.reference }))
  const action = event.target.closest('[data-go]')?.dataset.go
  if (action === 'tour' || action === 'access') {
    alertBox.textContent = ''
    go(action)
  } else if (action) run(() => go(action))
})
$('#close').onclick = () => modal.close()
modal.onchange = event => {
  if (!['scenario', 'upload'].includes(event.target.id)) return
  return run(() => handlePolicyChange(event.target))
}

async function handlePolicyChange(target) {
  if (target.id === 'scenario') return go('switch', { scenario: target.value })
  const file = target.files?.[0]
  if (!file) return
  target.value = ''
  if (file.size > 4096) throw Error('Choose a small demo certificate.')
  const raw = await file.text()
  let data
  try { data = JSON.parse(raw) } catch { throw Error('Choose a valid demo JSON file.') }
  if (!data?.proof || !data.signature) throw Error('Missing signed proof.')
  await go('submit', data)
}
modal.addEventListener('click', event => {
  if (event.target !== modal) return
  const box = modal.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) modal.close()
})

modal.onsubmit = event => {
  event.preventDefault()
  const fields = Object.fromEntries(new FormData(event.target))
  if (event.target.id === 'sale') return run(() => go('issue', fields))
  if (event.target.id === 'lookup') return run(() => go('lookup', fields))
  if (event.target.id === 'chat') return run(() => query(fields.question, card, api))
}
// A visitor can click a control while the browser adapter is loading.
// Share that request instead of dropping the first interaction.
const initial = go('load').catch(() => {})

// A deliberate reload replays the story, including on bookmarked sections.
const tourKey = 'lifeclaim:welcome'
const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload'
const signedOut = sessionStorage.getItem('lifeclaim:signout')
sessionStorage.removeItem('lifeclaim:signout')
if ((!signedOut && reloaded) || (!sessionStorage.getItem(tourKey) && !signedIn() && (!location.hash || location.hash === '#home'))) {
  sessionStorage.setItem(tourKey, 'seen')
  modal.addEventListener('close', () => document.body.classList.remove('opening'), { once: true })
  walkthrough(show)
} else {
  document.body.classList.remove('opening')
}
