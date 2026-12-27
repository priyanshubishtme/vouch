import { saleForm, printCard } from './sale.js'

const $ = selector => document.querySelector(selector)
const modal = $('dialog')
const content = $('article')
const alertBox = $('[role=alert]')
const money = n => '₹' + n.toLocaleString('en-IN')
const date = n => new Date(n).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const row = (label, value) => `<div class="row"><span>${label}</span><strong>${value}</strong></div>`
const button = (action, title, type = 'primary') => `<button class="${type}" data-go="${action}">${title}</button>`
const link = (action, title) => button(action, title, 'secondary')
let card
let busy = false
let chat = []

async function api(action, data = {}) {
  const response = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, policy: card?.policy, ...data })
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}

function show(title, html) {
  content.innerHTML = `<h2 id="title">${title}</h2>` + html
  if (!modal.open) modal.showModal()
  $('#close').focus()
  modal.scrollTop = 0
}

function summary() {
  return `<div class="panel">
    <small>Life cover · ${card.policy}</small>
    <h3>${money(card.amount)}</h3>
    ${row('Insured', card.insured)}
    ${row('Nominee', card.nominee)}
    ${row('Verified account', card.account)}
    ${row('Status', card.status)}
  </div>`
}

function guide() {
  show('How it works', `
    <p>This is an interactive demo with fictional records. No real money moves.</p>
    <h3>1. Open your Claim Card</h3>
    <p>At issue, the insurer records the nominee, verifies their bank account and captures consent for claim checks.</p>
    <h3>2. Provide one proof</h3>
    <p>Submit a signed demo death certificate. Vouch checks the signature and assembles the policy, KYC, bank and permitted medical evidence.</p>
    <h3>3. Follow the decision</h3>
    <p>Track every check. A claims officer reviews the file and signs the decision. Only approval triggers a simulated UPI transfer.</p>
    ${button('card', 'Open Claim Card')}`)
}

function openCard() {
  show('My Claim Card', `
    <label>Demo policy
      <select id="scenario">
        <option value="standard">Standard · Clean claim</option>
        <option value="recent">Recent policy · Disclosure review</option>
        <option value="large">High value · Field investigation</option>
        ${card.hasCustom ? '<option value="custom">Issued at demo counter</option>' : ''}
      </select>
    </label>
    ${summary()}
    <details>
      <summary>Terms & consent at issue</summary>
      ${row('Nominee relation', card.relationship)}
      ${row('Penny-drop verification', 'Matched')}
      ${row('e-Insurance account', card.policy)}
      <p>Death during active cover from ${date(card.sold)} until ${date(card.ends)} pays the nominee after verification and approval. Events outside cover are excluded. Invalid evidence cannot be submitted.</p>
      <p>Section 45 demo rule: possible non-disclosure is reviewed within three years. Above ${money(card.threshold)}, field investigation is required.</p>
      <p>The clock runs from filing. Allow 15 days, or 45 with investigation. If late, estimated interest runs from filing at the sample bank rate of ${card.bankRate}% plus 2 percentage points.</p>
      <p>Hospital consent for verifying this claim was ${card.consent ? 'granted' : 'withheld'} at issue. The verified payout account cannot be edited here.</p>
    </details>
    ${card.filed ? button('track', 'Track claim') + link('confirm', 'Reset this demo') : button('start', 'Start a claim')}
    ${link('print', 'Print card')}
    ${card.hasCustom ? '' : link('sale', 'Issue a demo policy')}`)
  $('#scenario').value = card.scenario
}

function start() {
  if (card.filed) return track()
  show('Start a claim', `
    <p>${card.insured} · Policy ${card.policy}</p>
    <h3>One signed death certificate</h3>
    <p>Use our sample or upload its downloaded JSON file. Only fictional certificates from this demo are supported.</p>
    <div class="panel">
      <small>Demo registry</small>
      ${row('Certificate', 'DC-' + card.policy)}
      ${row('Name', card.insured)}
      ${link('download', 'Download sample ↓')}
    </div>
    ${button('submit', 'Submit sample certificate →')}
    <label>Or upload signed demo file<input type="file" accept=".json" id="upload"></label>
    ${link('card', 'View terms or change policy')}`)
}

function track(officer = false) {
  const title = officer ? 'Officer desk' : 'Track claim'
  if (!card.filed) return show(title, summary() +
    '<p>No claim has been filed for this policy.</p>' + button('start', 'Start a claim') + link('card', 'Change policy'))
  const investigating = card.status === 'Investigation'
  const form = `<form id="review">
    <h3>${investigating ? 'Record investigation findings' : 'Sign a decision'}</h3>
    <p>Demo officer role · Read the evidence and activity below before signing.</p>
    <label>${investigating ? 'Findings' : 'Reason for decision'}
      <textarea name="reason" required minlength="5" maxlength="400"></textarea>
    </label>
    <label>Type Asha Rao to sign<input name="signature" required autocomplete="off"></label>
    ${investigating ? '<button class="primary" value="resolve">Complete investigation</button>' :
      '<button class="primary" value="pay">Approve & simulate payout</button><button value="decline">Decline claim</button>'}
  </form>`
  show(title, `
    <small>${card.reference}</small>
    ${summary()}
    ${row('Filed', date(card.filed))}
    ${row(card.days + '-day deadline', date(card.due))}
    ${row('Estimated late interest', money(card.interest))}
    ${card.receipt ? `<div class="panel"><h3>${money(card.receipt.total)} · Simulated</h3>
      ${card.receipt.transaction} → ${card.receipt.account}</div>` : ''}
    ${!card.closed && !officer ? '<p>' + (investigating ? 'Investigation required. The original clock continues.' : 'Waiting for an officer to sign.') + '</p>' + button('officer', 'Open demo officer desk') : ''}
    ${officer && !card.closed ? form : ''}
    <h3>Activity</h3>
    ${card.events.slice().reverse().map(event => `<div class="panel">
      <small>${date(event.at)}</small>
      <strong>${event.title}</strong>
      ${event.reason ? '<p>' + escape(event.reason) + ' — ' + event.signature + '</p>' : ''}
    </div>`).join('')}
    <h3>Evidence at filing</h3>
    ${card.checks.map(check => `<div class="panel">
      <small>${check.result}</small>
      <strong>${check.rule}</strong>
      <p>${check.evidence}</p>
    </div>`).join('')}
    ${link('card', 'My Claim Card')} ${link('ask', 'Ask Vouch AI')}`)
}

function ask() {
  show('Ask Vouch AI', `
    <p>Local demo assistant · Policy ${card.policy}. Ask about this file using fictional details only.</p>
    ${chat.map(([q, a]) => `<div class="panel"><strong>${escape(q)}</strong><p>${escape(a)}</p></div>`).join('')}
    ${link('status', 'What happens next?')} ${link('deadline', 'When will I get paid?')}
    <form id="chat">
      <label>Question<input name="question" placeholder="Which documents do I need?" required maxlength="300"></label>
      <button class="primary">Ask Vouch</button>
    </form>${link('track', 'Track claim')}`)
  if (chat.length) modal.scrollTop = modal.scrollHeight
}

async function query(question) {
  const { reply } = await api('ask', { question })
  chat.push([question, reply])
  ask()
}

async function go(action, data) {
  switch (action) {
    case 'sale': return show('Issue a Claim Card', saleForm())
    case 'print': return printCard()
    case 'guide': return guide()
    case 'card': return openCard()
    case 'start': return start()
    case 'track': return track()
    case 'officer': return track(true)
    case 'ask': return ask()
    case 'status': return query('What happens next?')
    case 'deadline': return query('When will I get paid?')
    case 'confirm':
      return show('Reset demo?', '<p>Clear this policy’s claim and activity in this browser?</p>' +
        button('reset', 'Reset demo') + link('card', 'Cancel'))
    case 'download': {
      const blob = new Blob([JSON.stringify(await api('sample'))], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'demo-' + card.policy + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      return
    }
    case 'submit':
      data = { document: data ?? await api('sample') }
  }
  card = await api(action, data)
  chat = []
  $('#start').innerHTML = (card.filed ? 'View my claim' : 'Start a claim') + ' <b>→</b>'
  if (['switch', 'reset', 'issue'].includes(action)) openCard()
  if (action === 'review' || action === 'submit') track()
}

async function run(task) {
  if (busy) return
  busy = true
  alertBox.textContent = ''
  try {
    if (!card) await go('load')
    await task()
  } catch (error) {
    if (!modal.open) show('Unable to continue', '<p>Check the server and try again.</p>')
    alertBox.textContent = error.message
    alertBox.scrollIntoView({ block: 'nearest' })
  } finally {
    busy = false
  }
}

document.addEventListener('click', event => {
  const action = event.target.closest('[data-go]')?.dataset.go
  if (action) run(() => go(action))
})
$('#close').onclick = () => modal.close()
modal.onchange = event => run(async () => {
  if (event.target.id === 'scenario') return go('switch', { scenario: event.target.value })
  const file = event.target.files?.[0]
  if (!file) return
  event.target.value = ''
  if (file.size > 4096) throw Error('Choose a small demo certificate.')
  const raw = await file.text()
  let data
  try { data = JSON.parse(raw) } catch { throw Error('Choose a valid demo JSON file.') }
  if (!data?.proof || !data.signature) throw Error('Missing signed proof.')
  await go('submit', data)
})
modal.onsubmit = event => {
  event.preventDefault()
  const fields = Object.fromEntries(new FormData(event.target))
  if (event.target.id === 'sale') return run(() => go('issue', fields))
  run(() => event.target.id === 'chat' ? query(fields.question) :
    go('review', { ...fields, decision: event.submitter.value }))
}
window.onpointermove = event => {
  $('#glow').style.transform = `translate(${event.pageX - 190}px,${event.pageY - 190}px)`
}
run(() => {})
