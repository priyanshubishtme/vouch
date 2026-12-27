const menu = document.querySelector('#menu')
const navigation = document.querySelector('#navigation')
const header = document.querySelector('#home header')
const account = document.querySelector('#account')
const sessionKey = 'vouch:demo:customer'
const customer = 'VC-4821'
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
  return sessionStorage.getItem(sessionKey) === customer
}

function syncLabel() {
  account.textContent = signedIn() ? 'Account' : 'Sign in'
}

syncLabel()
window.addEventListener('pageshow', syncLabel)

// A guided role simulation. Never request a real phone number or password.
export function customerLogin(show, resume, card, action) {
  show('Customer sign-in', `
    <div class="identity">
      <small>${action === 'track' ? 'Sign in to track your claim' : action === 'start' ? 'Sign in to file your claim' : 'Policy nominee'}</small>
      <strong>${card.nominee}</strong>
      <span>${card.account}</span>
    </div>
    <form id="identify">
      <label>Customer ID
        <input required name="customer" value="${customer}" autocomplete="off" maxlength="12">
      </label>
      <p role="status">Use the assigned ID above. Your code appears here without an SMS.</p>
      <button class="primary">Get sign-in code →</button>
    </form>`, 'signin')
  document.querySelector('#identify').onsubmit = event => {
    event.preventDefault()
    event.stopPropagation()
    const form = event.currentTarget
    if (form.elements.customer.value.trim().toUpperCase() !== customer) {
      form.querySelector('[role=status]').textContent = 'ID not found. Use ' + customer + ' for this practice account.'
      form.elements.customer.select()
      return
    }
    verify(show, resume, card)
  }
}

function verify(show, resume, card) {
  const expires = Date.now() + 300000
  const code = String(100000 + Math.floor(Math.random() * 900000))
  show('Verify your code', `
    <p>Enter the six digits below to continue as ${card.nominee}. Your code expires in five minutes.</p>
    <div class="demo-code">
      <small>One-time code</small>
      <strong>${code}</strong>
      <button id="fill-code">Use this code</button>
    </div>
    <form id="verify">
      <label>Confirmation code
        <input name="digits" inputmode="numeric" autocomplete="off" maxlength="6"
          pattern="[0-9]{6}" placeholder="000000" required>
      </label>
      <p role="status"></p>
      <button class="primary">Sign in →</button>
    </form>
    <button id="renew">Generate a new code</button>`, 'signin')
  const form = document.querySelector('#verify')
  const input = form.elements.digits
  document.querySelector('#fill-code').onclick = () => {
    input.value = code
    form.querySelector('[role=status]').textContent = ''
    input.focus()
  }
  document.querySelector('#renew').onclick = () => verify(show, resume, card)
  form.onsubmit = event => {
    event.preventDefault()
    event.stopPropagation()
    if (Date.now() > expires) {
      form.querySelector('[role=status]').textContent = 'Code expired. Generate a new code below.'
      return
    }
    if (input.value !== code) {
      form.querySelector('[role=status]').textContent = 'That code doesn’t match. Use the code above.'
      input.select()
      return
    }
    sessionStorage.setItem(sessionKey, customer)
    syncLabel()
    resume()
  }
}

export function profile(show, card) {
  show('My account', `
    <div class="identity">
      <small>Customer ID · ${customer}</small>
      <strong>${card.nominee}</strong>
      <span>${card.filedClaims.length} filed in this browser</span>
    </div>
    <div class="account-links">
      <button data-go="card">My Claim Card <span>↗</span></button>
      <button data-go="start">${card.filed ? 'View current claim' : 'Start a claim'} <span>↗</span></button>
      <button data-go="track">Find a claim by reference <span>↗</span></button>
      <button data-go="access">Claim services <span>↗</span></button>
    </div>
    <p>Signing out ends this session. Claims stay on this device.</p>
    <button id="signout" class="secondary">Sign out</button>`, 'account')
  document.querySelector('#signout').onclick = () => {
    sessionStorage.removeItem(sessionKey)
    syncLabel()
    location.reload()
  }
}
