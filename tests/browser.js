import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const port = 37172
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: String(port), VOUCH_DB: ':memory:', HOST: '127.0.0.1', VOUCH_OFFICER_PASSWORD: 'demo-test' }
})
let browser
try {
  await once(server.stdout, 'data')
  browser = await chromium.launch()
  for (const [width, height, scenario] of [[1366, 768, 'standard'], [390, 844, 'recent'], [768, 1024, 'large']]) {
    const page = await browser.newPage({ viewport: { width, height } })
    page.setDefaultTimeout(4500)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const click = selector => page.locator(selector).first().click()
    const check = text => page.getByText(text, { exact: false }).first().waitFor()
    const desk = await browser.newPage({ viewport: { width, height } })
    desk.setDefaultTimeout(5000)
    desk.on('pageerror', error => errors.push(error.message))
    await desk.goto('http://127.0.0.1:' + port + '/officer')
    assert.equal(await desk.inputValue('[name=id]'), 'AR-01')
    assert.match(await desk.innerText('#login-help'), /[.]env[.]officer/)
    await desk.fill('[name=id]', ' ar-01 ')
    await desk.fill('[name=password]', 'demo-test')
    await desk.click('#login button.primary')
    await desk.waitForSelector('#files')
    const openFile = async () => {
      const reference = await page.locator('#reference').innerText()
      await desk.click('[data-action=refresh]')
      await desk.click('[data-tab=Open]')
      await desk.click('[data-open="' + reference + '"]')
      await desk.waitForSelector('#review')
    }
    const sign = async decision => {
      await desk.fill('textarea', 'Demo evidence reviewed and confirmed')
      await desk.fill('[name=signature]', 'Asha Rao')
      await desk.check('.verify input')
      await desk.click('[value=' + decision + ']')
      await desk.waitForSelector('[value=' + decision + ']', { state: 'detached' })
      if (scenario === 'standard' && decision === 'pay') {
        await page.waitForSelector('.receipt', { timeout: 12000 })
        return
      }
      await click('[data-go=refresh]')
    }
    await page.goto('http://127.0.0.1:' + port, { waitUntil: 'networkidle' })
    await page.click('#close')
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
    if (width <= 1100) await click('#menu')
    await click('header [data-go=card]')
    await page.click('#signup-tab')
    await page.fill('[name=fullName]', 'Priya Singh')
    await page.fill('[name=username]', 'tester')
    await page.fill('[name=password]', 'practice12')
    await page.fill('[name=confirm]', 'practice12')
    await page.click('#identify button')
    if (scenario !== 'standard') {
      await page.selectOption('#scenario', scenario)
      await check('Life cover · ' + (scenario === 'large' ? '214788303' : '214788302'))
    }
    await click('dialog [data-go=start]')
    await page.fill('#claimant', 'Priya Singh')
    if (scenario === 'standard') {
      await page.setInputFiles('#upload', {
        name: 'unsigned.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          proof: { name: 'Arjun Sharma' },
          signature: 'invalid'
        }))
      })
      await check('Signature could not be verified')
      assert.equal(await page.locator('#upload').isVisible(), true)
      const download = page.waitForEvent('download')
      await click('[data-go=download]')
      await page.setInputFiles('#upload', await (await download).path())
    } else {
      await click('[data-go=submit]')
    }
    await check(scenario === 'standard' ? '15-day deadline' : '45-day deadline')
    await openFile()
    if (scenario !== 'standard') {
      assert.equal(await desk.locator('[value=pay]').count(), 0)
      await sign('resolve')
      await check('Investigation completed')
    }
    await sign('pay')
    await check('UPI-DEMO')
    await page.reload({ waitUntil: 'networkidle' })
    await page.click('#close')
    await click('#start')
    await check('UPI-DEMO')
    await click('dialog [data-go=ask]')
    await click('[data-question]')
    await check('Your simulated transfer reference')
    if (scenario === 'standard') {
      await click('dialog [data-go=track]')
      const paidReference = await page.locator('#reference').innerText()
      await click('#close')
      await click('header [data-go=card]')
      await click('dialog [data-go=plans]')
      await click('[data-plan=custom]')
      await page.fill('[name=insured]', 'Arjun Sharma')
      await page.selectOption('[name=identity]', 'KY-844')
      await page.check('[name=terms]')
      await page.fill('[name=signature]', 'Arjun Sharma')
      await click('#sale button')
      await check('Penny-drop failed')
      await page.selectOption('[name=bankId]', 'SB-7512')
      await click('#sale button')
      await check('Dev Sharma')
      await check('Life cover · 214788304')
      await click('dialog [data-go=start]')
      await page.fill('#claimant', 'Priya Singh')
      await click('[data-go=submit]')
      await check('No records requested')
      await openFile()
      await sign('decline')
      await check('Officer declined claim')
      await click('dialog [data-go=card]')
      await click('[data-go=confirm]')
      await click('[data-go=reset]')
      await check('Dev Sharma')
      await page.getByText('Issued', { exact: true }).waitFor()
      await click('#close')
      await click('nav [data-go=track]')
      await page.fill('#lookup input', paidReference)
      await click('#lookup button')
      await check('UPI-DEMO')
      assert.equal(await page.locator('#reference').innerText(), paidReference)
    }
    assert.deepEqual(errors, [])
    console.log('Passed', scenario, width, height)
    await desk.click('#logout')
    await desk.waitForSelector('#login')
    await desk.close()
    await page.close()
  }
} finally {
  await browser?.close()
  server.kill()
}
