import { saleForm, printCard } from './sale.js'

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
  $('#title').tabIndex = -1
  $('#title').focus({ preventScroll: true })
  modal.scrollTop = 0
}

function summary() {
  return `<section class="ticket">
    <div class="ticket-head">
      <small>Life cover · ${card.policy}</small>
      <span class="serial-bars" aria-hidden="true"></span>
    </div>
    <h3>${money(card.amount)}</h3>
    ${row('Insured', card.insured)}
    ${row('Nominee', card.nominee)}
    ${row('Verified account', card.account)}
    ${row('Status', card.status)}
  </section>`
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
    <div class="ticket">
      <div class="ticket-head"><small>Demo registry</small><span class="serial-bars"></span></div>
      ${row('Certificate', 'DC-' + card.policy)}
      ${row('Name', card.insured)}
      ${link('download', 'Download sample ↓')}
    </div>
    ${button('submit', 'Submit sample certificate →')}
    <label class="upload">↑ Upload a signed demo file<input type="file" accept=".json" id="upload"></label>
    ${link('card', 'View terms or change policy')}`)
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

function reviewForm(investigating) {
  const title = investigating ? 'Record investigation findings' : 'Sign a decision'
  return `<form id="review">
    <h3>${title}</h3>
    <p>Demo officer · Asha Rao</p>
    <label>${investigating ? 'Findings' : 'Reason for decision'}
      <textarea name="reason" required minlength="5" maxlength="400"></textarea>
    </label>
    <label>Type Asha Rao to sign
      <input name="signature" required autocomplete="off">
    </label>
    ${investigating ? '<button class="primary" value="resolve">Complete investigation</button>' :
      '<button class="primary" value="pay">Approve & simulate payout</button><button value="decline">Decline claim</button>'}
  </form>`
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

function track(officer = false) {
  const title = officer ? 'Officer desk' : 'Track claim'
  if (!card.filed) {
    return show(title, summary() +
      '<p>No claim has been filed for this policy.</p>' +
      button('start', 'Start a claim') + link('card', 'Change policy'))
  }
  const investigating = card.status === 'Investigation'
  const explanation = investigating
    ? 'An investigation is required. The original clock continues.'
    : 'The file is ready for the officer to review.'
  show(title, `
    <div class="ticket-head">
      <small>${card.reference}</small>
      <strong>${card.status}</strong>
    </div>
    ${progress()}
    ${receipt()}
    ${row('Filed', date(card.filed))}
    ${row(card.days + '-day deadline', date(card.due))}
    ${row('Estimated late interest', money(card.interest))}
    ${!card.closed && !officer ? '<p>' + explanation + '</p>' +
      button('officer', 'Open demo officer desk') : ''}
    ${officer ? summary() + checks() + activity() : activity() + checks()}
    ${officer && !card.closed ? reviewForm(investigating) : ''}
    ${link('card', 'My Claim Card')} ${link('ask', 'Ask Vouch AI')}`)
}

function ask() {
  show('Ask Vouch AI', `
    <small>Demo assistant · Policy ${card.policy}</small>
    <div class="conversation" role="log">
      ${chat.length ? chat.map(([q, a]) => `
        <div class="question">${escape(q)}</div>
        <div class="answer"><svg><use href="#cat"/></svg><span>${escape(a)}</span></div>
      `).join('') : `
        <div class="answer">
          <svg><use href="#cat"/></svg>
          <span>I can explain your cover, the checks on your file or the next step. Please use fictional details only.</span>
        </div>`}
    </div>
    ${link('status', 'What happens next?')} ${link('deadline', 'When will I get paid?')}
    <form id="chat">
      <input aria-label="Question" name="question" placeholder="Ask about this claim…" required maxlength="300">
      <button class="primary" aria-label="Ask Vouch"><svg><use href="#arrow"/></svg></button>
    </form>${link('track', 'Track claim')}`)
  if (chat.length) {
    modal.scrollTop = modal.scrollHeight
    $('#chat input').focus({ preventScroll: true })
  }
}

async function query(question) {
  question = question.trim()
  if (!question) {
    $('#chat input').focus()
    throw Error('Enter a question first.')
  }
  const { reply } = await api('ask', { question })
  chat.push([question, reply])
  ask()
}

async function go(action, data) {
  switch (action) {
    case 'sale': return show('Issue a Claim Card', saleForm())
    case 'print': return printCard()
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
  $('#start').textContent = card.filed ? 'View my claim' : 'Start a claim'
  $('#message').innerHTML = card.filed ? 'Claim update<br>' + card.status : 'Hi, I’m Vouch.<br>How can I help?'
  if (['switch', 'reset', 'issue'].includes(action)) openCard()
  if (action === 'review' || action === 'submit') track()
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
    if (!card) await go('load')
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
  run(() => event.target.id === 'chat' ? query(fields.question) :
    go('review', { ...fields, decision: event.submitter.value }))
}
run(() => {})
