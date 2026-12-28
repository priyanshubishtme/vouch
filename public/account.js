import { validName } from './plans.js'

const menu = document.querySelector('#menu')
const navigation = document.querySelector('#navigation')
const header = document.querySelector('#home header')
const account = document.querySelector('#account')
const sessionKey = 'claimcard:session'
const accountKey = name => 'claimcard:profile:' + name
export const owner = () => sessionStorage.getItem(sessionKey) || ''

const compact = matchMedia('(max-width: 1100px)')

function toggle(open) {
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
  navigation.classList.toggle('expanded', open)
}

menu.onclick = () => toggle(!navigation.classList.contains('expanded'))
compact.addEventListener('change', () => toggle(false))
navigation.addEventListener('click', event => {
  if (!compact.matches || !event.target.closest('button,a')) return
  toggle(false)
  menu.focus({ preventScroll: true })
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('expanded')) {
    toggle(false)
    menu.focus()
  }
})
document.addEventListener('pointerdown', event => {
  if (!header.contains(event.target)) toggle(false)
})
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) toggle(false)
})

export function signedIn() {
  return Boolean(owner())
}

function syncLabel() {
  account.textContent = signedIn() ? 'Account' : 'Sign in'
}

syncLabel()
window.addEventListener('pageshow', event => {
  // A restored history entry may belong to a previous account in this tab.
  if (event.persisted) location.reload()
  else syncLabel()
})

// The password-derived workspace key lives only in this tab. The directory
// stores a salted verifier. Pages is a local demonstration, not a bank login.
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('')

async function derive(password, salt) {
  const encode = text => new TextEncoder().encode(text)
  const base = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits'])
  const key = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encode(salt), iterations: 600000
  }, base, 256)
  return { workspace: hex(key), verifier: hex(await crypto.subtle.digest('SHA-256', key)) }
}

export function customerLogin(show, resume, action, signup = false) {
  const purpose = {
    start: 'File a claim', track: 'Track a claim', card: 'My Claim Card',
    agreement: 'Filing agreement', account: 'My dashboard', sale: 'Buy life insurance'
  }
  show(signup ? 'Create account' : 'Sign in', `
    <div class="auth-tabs">
      <button id="login-tab" aria-pressed="${!signup}">Sign in</button>
      <button id="signup-tab" aria-pressed="${signup}">Sign up</button>
    </div>
    ${signup ? '<button id="alias" type="button">Generate a temporary email ↗</button>' : ''}
    <form id="identify">
      <p>Continue to <strong>${purpose[action]}</strong>. Use a unique practice login for this browser only.</p>
      ${signup ? `<label>Full name for your demo profile
        <input name="fullName" required maxlength="64" autocomplete="off" placeholder="Use a fictional name">
      </label>
      <label>What brings you here?
        <select name="goal">
          <option>File a claim</option>
          <option>Explore life cover</option>
          <option>Follow an existing claim</option>
        </select>
      </label>` : ''}
      <label>Username or temporary email
        <input required name="username" maxlength="64" autocomplete="off" autocapitalize="none"
          spellcheck="false" placeholder="e.g. river_21">
      </label>
      <small id="alias-note" hidden>Keep this address for sign-in. It has no inbox.</small>
      <label class="password-field">Password
        <input type="password" required name="password" minlength="8" maxlength="128"
          autocomplete="off" placeholder="${signup ? 'At least 10 characters' : 'Your password'}">
      </label>
      ${signup ? '<label>Confirm password<input type="password" name="confirm" autocomplete="off" required></label>' : ''}
      ${signup ? '<p id="password-check" aria-live="polite">Use 10 or more characters with a letter and a number.</p>' : ''}
      <p role="status"></p>
      <button class="primary">${signup ? 'Create account' : 'Sign in'} →</button>
    </form>`, 'signin')
  document.querySelector('#login-tab').onclick = () => customerLogin(show, resume, action)
  document.querySelector('#signup-tab').onclick = () => customerLogin(show, resume, action, true)
  const form = document.querySelector('#identify')
  function passwordIssue() {
    const { password, confirm, username } = form.elements
    const value = password.value
    if (value.length < 10 || !/\p{L}/u.test(value) || !/[0-9]/.test(value))
      return 'Use 10 or more characters with a letter and a number.'
    if (value.toLowerCase() === username.value.trim().toLowerCase())
      return 'Choose a password different from your username.'
    if (value !== confirm.value) return 'Passwords do not match.'
    return ''
  }
  if (signup) form.oninput = () => {
    const issue = passwordIssue()
    document.querySelector('#password-check').textContent = issue || '✓ Passwords match and meet the requirements.'
  }
  if (signup) document.querySelector('#alias').onclick = () => {
    const input = form.elements.username
    input.value = crypto.randomUUID().slice(0, 8) + '@demo.invalid'
    document.querySelector('#alias-note').hidden = false
    input.select()
    document.querySelector('#alias').textContent = 'Generate another address ↗'
  }
  form.onsubmit = async event => {
    event.preventDefault()
    event.stopPropagation()
    const status = form.querySelector('[role=status]')
    const submit = form.querySelector('button')
    if (submit.disabled) return
    const { username, password, fullName, goal } = Object.fromEntries(new FormData(form))
    const name = username.trim().toLowerCase()
    const key = accountKey(name)
    submit.disabled = true
    status.textContent = 'Checking account…'
    try {
      if (!/^(?:[a-z0-9_]{3,32}|[a-f0-9]{8}@demo[.]invalid)$/.test(name))
        throw Error('Use 3–32 letters, numbers or underscores, or generate a temporary email in Sign up.')
      const stored = JSON.parse(localStorage.getItem(key))
      if (signup && !validName(fullName.trim())) throw Error('Enter a name using letters, spaces, hyphens or apostrophes.')
      if (signup && passwordIssue()) throw Error(passwordIssue())
      if (signup && stored) throw Error('Username already registered. Sign in or choose another.')
      if (!signup && !stored) throw Error('Account not found in this browser. Choose Sign up.')
      const salt = stored?.salt || crypto.randomUUID()
      const { workspace, verifier } = await derive(password, salt)
      if (!form.isConnected || !form.closest('dialog').open) return
      if (signup) {
        if (localStorage.getItem(key)) throw Error('Username already registered.')
        localStorage.setItem(key, JSON.stringify({ salt, verifier, fullName: fullName.trim(), goal }))
      } else if (verifier !== stored.verifier) throw Error('Incorrect password. Try again.')
      sessionStorage.setItem(sessionKey, workspace)
      sessionStorage.setItem('claimcard:name', name)
      syncLabel()
      resume()
    } catch (error) {
      status.textContent = error.message
    } finally {
      submit.disabled = false
    }
  }
}

export function profile(show, card) {
  const username = sessionStorage.getItem('claimcard:name')
  const details = JSON.parse(localStorage.getItem(accountKey(username))) || {}
  const pending = card.filedClaims.filter(file => !['Paid','Declined'].includes(file.status)).length
  show('My dashboard', `
    <div class="identity">
      <small>Signed in as <b id="username"></b></small>
      <strong id="display-name"></strong>
      <span>My goal · <b id="goal"></b></span>
    </div>
    <div class="totals">
      <div><strong>${card.purchased.length}</strong>Plans bought</div>
      <div><strong>${card.filedClaims.length}</strong>Claims filed</div>
      <div><strong>${pending}</strong>In review</div>
    </div>
    <div class="account-links">
      <button data-go="card">My Claim Card <span>↗</span></button>
      <button data-go="plans">Buy life insurance <span>↗</span></button>
      ${card.filed ? '' : '<button data-go="start">Start a claim <span>↗</span></button>'}
      <button data-go="track">Check claim status <span>↗</span></button>
      <button data-go="access">Help centre <span>↗</span></button>
    </div>
    <h3>My policies</h3>
    <div class="account-links">
      ${card.purchased.map(plan => `<button data-plan="${plan.id}">${plan.name} · ${plan.policy}<span>${plan.status} ↗</span></button>`).join('') ||
        '<p>You can buy a demo plan or try the example policies in My Claim Card.</p>'}
    </div>
    <h3>Claim activity</h3>
    <div class="account-links">
      ${card.filedClaims.map(file => `<button data-reference="${file.reference}">${file.reference}<span>${file.status} ↗</span></button>`).join('') ||
        '<p>Once you file, your reference and status will appear here.</p>'}
    </div>
    <p>Signing out ends this session. Claims stay on this device.</p>
    <button id="signout" class="secondary">Sign out</button>`, 'account')
  document.querySelector('#username').textContent = username
  document.querySelector('#display-name').textContent = details.fullName || username
  document.querySelector('#goal').textContent = details.goal || 'Life insurance'

  document.querySelector('#signout').onclick = () => {
    sessionStorage.removeItem(sessionKey)
    sessionStorage.removeItem('claimcard:name')
    syncLabel()
    sessionStorage.setItem('lifeclaim:signout', '1')
    location.reload()
  }
}
