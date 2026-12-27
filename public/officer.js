const $ = selector => document.querySelector(selector)
const main = $('main')
const alert = $('[role=alert]')
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const date = timestamp => new Date(timestamp).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
const money = n => '₹' + n.toLocaleString('en-IN')
let queue = []
let filter = 'Open'
let current
let busy = false
let expires
const preview = document.documentElement.hasAttribute('data-preview')

function signIn() {
  clearTimeout(expires)
  current = null
  queue = []
  $('#logout').hidden = true
  main.innerHTML = `
    <section class="login">
      <div>
        <small>SBI Life IdeationX · Concept demo</small>
        <h1>Officer desk</h1>
        <p>In this example, the bank confirms the account holder. The insurer’s officer reviews the evidence and signs a decision. The nominee sees the signed reason in Track claim.</p>
        <div class="scan"></div>
      </div>
      <form id="login">
        ${preview ? `
        <h2>Officer demo</h2>
        <p>Explore the queue as Asha Rao. This public simulation only shows claims filed in this browser.</p>
        <button class="primary">Enter officer demo →</button>
        <a href="./">File a sample first ↗</a>
        ` : `
        <h2>Sign in</h2>
        <label>Officer ID<input name="id" autocomplete="username" required placeholder="AR-01"></label>
        <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
        <button class="primary">Open my queue →</button>
        <details>
          <summary>Demo access</summary>
          <p>Officer AR-01 · Asha Rao. Use the password in the local .env.officer file or request it from the demo host.</p>
        </details>
        `}
      </form>
    </section>`
}

async function request(action, data = {}) {
  if (preview) {
    const { previewDesk } = await import('./pages.js')
    return previewDesk(action, data)
  }
  const response = await fetch('/desk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data })
  })
  const result = await response.json()
  if (response.status === 401 && action !== 'login') signIn()
  if (!response.ok) throw Error(result.error)
  return result
}

function display(markup) {
  $('#logout').hidden = false
  main.innerHTML = markup
  window.scrollTo(0, 0)
}

function matches(file, tab) {
  if (tab === 'Closed') return file.closed
  if (tab === 'Investigations') return file.status === 'Investigation'
  return !file.closed
}

function rows() {
  const term = $('#search').value.toLowerCase().trim()
  const filtered = queue.filter(item => matches(item, filter) &&
    [item.insured, item.reference, item.policy].join(' ').toLowerCase().includes(term))
  $('#files').innerHTML = filtered.map(item => `
    <button class="file" data-open="${item.reference}">
      <span><strong>${item.reference}</strong><br>${item.insured} · ${item.policy}</span>
      <span>${item.status}</span>
      <span>${money(item.amount)}</span>
      <span>Due ${date(item.due)} →</span>
    </button>`).join('') || `<p class="empty">${queue.length
      ? 'No claims match this view.'
      : 'No claims yet. File a sample in Customer view, then refresh the queue.'}</p>`
  document.querySelectorAll('[data-tab]').forEach(tab => {
    tab.setAttribute('aria-pressed', String(tab.dataset.tab === filter))
  })
}

async function inbox() {
  queue = await request('queue')
  current = null
  display(`
    <small>Insurer demo · AR-01 / Asha Rao</small>
    <div class="pair"><h1>Claims queue</h1><button data-action="refresh">↻ Refresh</button></div>
    <details>
      <summary>How to review a claim</summary>
      <ol>
        <li>Open a claim and compare the certificate, nominee and verified account.</li>
        <li>Read all checks. For an investigation, record findings first. The deadline stays fixed.</li>
        <li>Enter a reason, sign and choose a decision. Approval generates a simulated receipt. The family can read the signed reason.</li>
      </ol>
    </details>
    <div class="tools">
      ${['Open', 'Investigations', 'Closed'].map(tab => `
        <button data-tab="${tab}">${tab} · ${queue.filter(file => matches(file, tab)).length}</button>`).join('')}
      <input id="search" aria-label="Search claims" placeholder="Name, policy or reference">
    </div>
    <section id="files" aria-live="polite"></section>`)
  $('#search').oninput = rows
  rows()
}

function decisionForm(file) {
  if (file.closed) return `<h3>${file.status}</h3>
    <p>${file.receipt ? 'Simulated transfer · ' + file.receipt.transaction + ' · ' + money(file.receipt.total) : 'No payout issued.'}</p>`
  const investigating = file.status === 'Investigation'
  return `<form id="review">
    <h3>${investigating ? 'Investigation findings' : 'Officer decision'}</h3>
    <label>${investigating ? 'Findings' : 'Reason'} visible to the family
      <textarea name="reason" required minlength="5" maxlength="400"></textarea>
    </label>
    <label>Type Asha Rao to sign<input name="signature" required autocomplete="off"></label>
    <label class="verify"><input type="checkbox" required>I checked the evidence and verified nominee.</label>
    ${investigating ? '<button class="primary" value="resolve">Complete investigation</button>' :
      '<button class="primary" value="pay">Approve simulated payout</button><button value="decline">Decline claim</button>'}
  </form>`
}

function renderFile(file) {
  current = file
  display(`
    <button data-action="refresh">← All claims</button>
    <div class="pair"><h1>${file.reference}</h1><strong>${file.status}</strong></div>
    <section class="columns">
      <div>
        <small>Policy ${file.policy} / ${file.insured}</small>
        <h2>Evidence</h2>
        ${file.checks.map(check => `<div class="entry">
          <div class="pair"><strong>${check.rule}</strong><small>${check.result}</small></div>
          <p>${check.evidence}</p>
        </div>`).join('')}
        <h3>Activity</h3>
        ${file.events.map(event => `<div class="entry">
          <small>${date(event.at)}</small> · ${event.title}
          ${event.reason ? '<p>' + escape(event.reason) + ' — ' + event.signature + '</p>' : ''}
        </div>`).join('')}
      </div>
      <aside>
        <small>Due ${date(file.due)} · ${file.days} days</small>
        <h2>${money(file.amount)}</h2>
        <p>${file.nominee} · ${file.account}</p>
        ${file.interest ? '<p>Late interest ' + money(file.interest) + '</p>' : ''}
        ${decisionForm(file)}
      </aside>
    </section>`)
}

async function run(task) {
  if (busy) return
  busy = true
  alert.textContent = ''
  try {
    await task()
  } catch (error) {
    alert.textContent = error.message
  } finally {
    busy = false
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button || button.form) return
  const { tab, open, action } = button.dataset
  run(async () => {
    if (button.id === 'logout') {
      await request('logout')
      return signIn()
    }
    if (tab) {
      filter = tab
      rows()
    }
    if (open) renderFile(await request('open', { reference: open }))
    if (action === 'refresh') await inbox()
  })
})

function authenticated() {
  clearTimeout(expires)
  expires = setTimeout(signIn, 30 * 60 * 1000)
  return inbox()
}

document.addEventListener('submit', event => {
  event.preventDefault()
  const fields = Object.fromEntries(new FormData(event.target))
  run(async () => {
    if (event.target.matches('#login')) {
      await request('login', fields)
      return authenticated()
    }
    const decision = event.submitter?.value
    if (!decision) return
    const result = await request('review', {
      ...fields, decision, reference: current.reference, status: current.status
    })
    filter = result.closed ? 'Closed' : 'Open'
    renderFile(result)
  })
})

async function restore() {
  const session = await request('session')
  if (session.authenticated) return authenticated()
  signIn()
}

window.addEventListener('pageshow', event => {
  if (event.persisted) run(restore)
})
restore().catch(error => {
  signIn()
  alert.textContent = error.message
})
