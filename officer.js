import { figures } from './figures.js'

const $ = selector => document.querySelector(selector)
const main = $('main')
const alert = $('[role=alert]')
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const date = timestamp => new Date(timestamp).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'UTC' })
const money = n => '₹' + n.toLocaleString('en-IN')
let queue = []
let filter = 'Open'
let search = ''
let order = 'due'
let current
let busy = false
let expires
const preview = document.documentElement.hasAttribute('data-preview')

function signIn() {
  clearTimeout(expires)
  filter = 'Open'
  search = ''
  order = 'due'
  current = null
  queue = []
  $('#logout').hidden = true
  main.innerHTML = `
    <section class="login">
      <div>
        <small>SBI Life IdeationX · Concept demo</small>
        <h1>Officer desk</h1>
        <p>Check the evidence and sign a decision. The family will see your reason on their claim timeline.</p>
        <div class="officer-art" aria-hidden="true">${figures[4]}</div>
      </div>
      <form id="login">
        <small>${preview ? 'Public demo' : 'Local server'}</small>
        <h2>Officer sign-in</h2>
        <p>${preview ? 'Review claims filed in this browser.' : 'Review claims filed on this server.'}</p>
        <label>Officer ID<input name="id" autocomplete="username" required value="AR-01"></label>
        <label for="pass">${preview ? 'Practice password' : 'Local officer password'}</label>
        <div class="secret">
          <input id="pass" name="password" type="password" required autocomplete="current-password" aria-describedby="login-help">
          <button type="button" id="reveal" aria-label="Show password">Show</button>
        </div>
        <p id="login-help">${preview
          ? 'Use the <a href="https://github.com/priyanshubishtme/vouch#public-demo" target="_blank" rel="noopener">public demo credentials ↗</a> in the project README.'
          : 'Use the value after the equals sign in <code>.env.officer</code> in the project folder, or the password configured by your host.'}</p>
        <button class="primary">Open my queue →</button>
        ${preview ? '' : '<p class="alternate">Using the public demo password? <a href="https://priyanshubishtme.github.io/vouch/officer.html">Open the public desk ↗</a> Its queue is separate.</p>'}
      </form>
    </section>`
  $('#reveal').onclick = event => {
    const visible = $('#pass').type === 'text'
    $('#pass').type = visible ? 'password' : 'text'
    event.target.textContent = visible ? 'Show' : 'Hide'
    event.target.setAttribute('aria-label', event.target.textContent + ' password')
  }
}

async function request(action, data = {}) {
  if (preview) {
    const { previewDesk } = await import('./pages.js')
    if (!['session', 'login', 'logout'].includes(action) && !previewDesk('session').authenticated) signIn()
    return previewDesk(action, data)
  }
  const response = await fetch('/desk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data })
  })
  const result = await response.json()
  if (response.status === 401 && action !== 'login') signIn()
  if (response.status === 401 && action === 'login')
    throw Error('Check your local password and officer ID. The public demo password only works on GitHub Pages.')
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
  search = $('#search').value
  order = $('#sort').value
  const term = search.toLowerCase().trim()
  const filtered = queue.filter(item => matches(item, filter) &&
    [item.insured, item.reference, item.policy].join(' ').toLowerCase().includes(term))
  if (order === 'amount') filtered.sort((a, b) => b.amount - a.amount)
  if (order === 'name') filtered.sort((a, b) => a.insured.localeCompare(b.insured))
  $('#headings').hidden = !filtered.length
  $('#files').innerHTML = filtered.map(item => `
    <button class="file" data-open="${item.reference}">
      <span><strong>${item.reference}</strong><br>${escape(item.insured)} · ${item.policy}</span>
      <span class="badge" data-state="${item.status}">${item.status}</span>
      <span>${money(item.amount)}</span>
      <span class="deadline">${!item.closed && item.due < Date.now() ? '<b>Overdue</b> ' : 'Due '}${date(item.due)} →</span>
    </button>`).join('') || `<p class="empty">${queue.length
      ? (!term && filter === 'Open' && queue.every(item => item.closed)
        ? 'All claims have been reviewed. Select Closed to see the decisions.'
        : 'No claims match this view.')
      : 'No claims yet. Start a claim in Customer view, then refresh this queue.'}</p>`
  document.querySelectorAll('[data-tab]').forEach(tab => {
    tab.setAttribute('aria-pressed', String(tab.dataset.tab === filter))
  })
}

async function inbox() {
  queue = await request('queue')
  current = null
  display(`
    <div class="officer-id"><b>AR</b> Asha Rao · Claims officer · AR-01</div>
    <div class="pair"><h1>Claims queue</h1><button data-action="refresh">↻ Refresh</button></div>
    <div class="metrics">
      <div>Awaiting decision<strong>${queue.filter(f => !f.closed && f.status !== 'Investigation').length}</strong></div>
      <div>Investigations<strong>${queue.filter(f => f.status === 'Investigation').length}</strong></div>
      <div>Past deadline<strong>${queue.filter(f => !f.closed && f.due < Date.now()).length}</strong></div>
    </div>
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
      <select id="sort" aria-label="Sort claims">
        <option value="due">Earliest deadline</option>
        <option value="amount">Highest benefit</option>
        <option value="name">Insured name</option>
      </select>
      <input id="search"  aria-label="Search claims" placeholder="Name, policy or reference">
    </div>
    <div class="register">
      <div id="headings" aria-hidden="true"><span>Claim & policy</span><span>Status</span><span>Benefit</span><span>Deadline</span></div>
      <section id="files" aria-live="polite"></section>
    </div>`)
  $('#search').value = search
  $('#sort').value = order
  $('#search').oninput = rows
  $('#sort').onchange = rows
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
    <div class="pair"><h1>${file.reference}</h1><strong class="badge" data-state="${file.status}">${file.status}</strong></div>
    <a class="jump" href="#decision">Go to ${file.closed ? 'outcome' : 'decision form'} ↓</a>
    <section class="columns">
      <div>
        <small>Policy ${file.policy}</small>
        <h2>${escape(file.insured)}</h2>
        <p>Filed by ${escape(file.claimant || file.nominee)}</p>
        <h3>Evidence checks</h3>
        ${file.checks.map(check => `<div class="entry">
          <div class="pair"><strong>${check.rule}</strong><small class="badge" data-state="${check.result}">${check.result}</small></div>
          <p>${check.evidence}</p>
        </div>`).join('')}
        <h3>Activity</h3>
        ${file.events.map(event => `<div class="entry">
          <small>${date(event.at)}</small> · ${event.title}
          ${event.reason ? '<p>' + escape(event.reason) + ' — ' + event.signature + '</p>' : ''}
        </div>`).join('')}
      </div>
      <aside id="decision" tabindex="-1">
        <small>Due ${date(file.due)} · ${file.days} days</small>
        <h2>${money(file.amount)}</h2>
        <p>Nominee · <strong>${file.nominee}</strong><br>Verified account · ${file.account}</p>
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
      fields.id = fields.id.trim().toUpperCase()
      await request('login', fields)
      return authenticated()
    }
    const decision = event.submitter?.value
    if (!decision) return
    const result = await request('review', {
      ...fields, decision, reference: current.reference, status: current.status
    })
    search = ''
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
