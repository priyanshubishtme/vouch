import { plans } from './plans.js'

const price = amount => '₹' + amount.toLocaleString('en-IN')
const terms = `
  <div class="terms">
    <h3>What your family receives</h3>
    <p>If the insured person dies during the term, the verified nominee receives the full benefit after approval. This includes death from illness or an accident.</p>
    <p><strong>Not covered</strong> · Death outside the term, hospital bills and disability. There’s no payment for living to the end of the term.</p>
    <p>Submit one signed death certificate. The policy, identity and bank records are checked automatically. A person reviews every decision.</p>
  </div>`

export function comparePlans(card) {
  return `<p>Choose a term life policy. Prices are fictional and no money will be charged. Each plan can be issued once per account.</p>
    <div class="plans">${[...plans].sort((a,b) => a.amount - b.amount).map(plan => {
      const owned = card.purchased.some(item => item.id === plan.id)
      return `<button data-plan="${plan.id}">
        <span><strong>${plan.name}</strong>${price(plan.amount)} · ${plan.years} years</span>
        <span>${owned ? 'View card' : price(plan.premium) + '/mo'} →</span>
      </button>`
    }).join('')}</div>
    ${terms}
    <p>Most reviews take up to 15 days in this demo. An investigation allows 45 days from filing. The Extended plan always needs a field check.</p>`
}

export function saleForm(id = 'custom') {
  const plan = plans.find(item => item.id === id)
  return `
    <div class="panel">
      <small>${plan.name} · Term life</small>
      <h3>${price(plan.amount)} · ${plan.years} years</h3>
      ${price(plan.premium)} per month · No real charge
    </div>
    ${terms}
    <p>To let you try a claim now, this demo starts the policy six years ago. Use a fictional policyholder name.</p>
    <form id="sale">
      <input type="hidden" name="plan" value="${plan.id}">
      <label>Policyholder’s full name
        <input name="insured" required maxlength="64" autocomplete="off" placeholder="Name of the person covered">
      </label>
      <label>Nominee KYC record
        <select name="identity">
          <option value="KY-721">Meera Sharma · Spouse</option>
          <option value="KY-844">Dev Sharma · Son</option>
        </select>
      </label>
      <label>Nominee’s bank account
        <select name="bankId">
          <option value="SB-4821">SBI •• 4821 · Meera Sharma</option>
          <option value="SB-7512">SBI •• 7512 · Dev Sharma</option>
        </select>
      </label>
      <h3>Purpose & consent</h3>
      <p>Claim Card uses policy, underwriting, nominee identity and account records to verify a death claim and route payment.</p>
      <label class="choice">
        <input type="checkbox" name="hospital">
        Allow hospital records to be checked for this claim only (optional).
      </label>
      <p>Possible non-disclosure is reviewed within three years. Field checks apply above ₹50,00,000. Allow 15 days from filing or 45 with investigation. Overdue interest uses 5.5% plus 2 percentage points from filing.</p>
      <label class="choice">
        <input type="checkbox" name="terms" required>
        I accept the policy terms and authorise nominee and bank verification.
      </label>
      <label>Type the policyholder’s name again to sign
        <input name="signature" required autocomplete="off">
      </label>
      <button class="primary">Verify & issue card</button>
    </form>`
}

export function printCard() {
  const terms = document.querySelector('article details')
  const wasOpen = terms.open
  terms.open = true
  window.print()
  terms.open = wasOpen
}
