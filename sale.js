export function saleForm() {
  return `
    <p>Review the original policy terms and verify a nominee. All bank and identity checks are simulated.</p>
    <div class="panel">
      <small>Policyholder · Arjun Sharma</small>
      <h3>₹25,00,000 · 20 years</h3>
      Cover pays the verified nominee for death during active cover after an officer approves. Death outside cover is excluded.
    </div>
    <form id="sale">
      <label>Nominee KYC record
        <select name="identity">
          <option value="KY-721">Meera Sharma · Spouse</option>
          <option value="KY-844">Dev Sharma · Son</option>
        </select>
      </label>
      <label>Account for penny-drop verification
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
      <label>Type Arjun Sharma to sign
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
