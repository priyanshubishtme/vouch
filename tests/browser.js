import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const port = 37172
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: String(port), VOUCH_DB: ':memory:', HOST: '127.0.0.1' }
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
    const sign = async decision => {
      await page.fill('textarea', 'Demo evidence reviewed and confirmed')
      await page.fill('[name=signature]', 'Asha Rao')
      await click('[value=' + decision + ']')
    }
    await page.goto('http://127.0.0.1:' + port, { waitUntil: 'networkidle' })
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
    await click('header [data-go=card]')
    if (scenario !== 'standard') {
      await page.selectOption('#scenario', scenario)
      await check(scenario === 'large' ? '214788303' : '214788302')
    }
    await click('dialog [data-go=start]')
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
    await click('dialog [data-go=officer]')
    if (scenario !== 'standard') {
      assert.equal(await page.locator('[value=pay]').count(), 0)
      await sign('resolve')
      await check('Investigation completed')
      await click('dialog [data-go=officer]')
    }
    await sign('pay')
    await check('UPI-DEMO')
    await page.reload({ waitUntil: 'networkidle' })
    await click('#start')
    await check('UPI-DEMO')
    await click('dialog [data-go=ask]')
    await click('[data-go=status]')
    await check('Your simulated transfer reference')
    if (scenario === 'standard') {
      await click('#close')
      await click('header [data-go=card]')
      await click('[data-go=sale]')
      await page.selectOption('[name=identity]', 'KY-844')
      await page.check('[name=terms]')
      await page.fill('[name=signature]', 'Arjun Sharma')
      await click('#sale button')
      await check('Penny-drop failed')
      await page.selectOption('[name=bankId]', 'SB-7512')
      await click('#sale button')
      await check('Dev Sharma')
      await check('214788304')
      await click('dialog [data-go=start]')
      await click('[data-go=submit]')
      await check('No records requested')
      await click('dialog [data-go=officer]')
      await sign('decline')
      await check('Officer declined claim')
      await click('dialog [data-go=card]')
      await click('[data-go=confirm]')
      await click('[data-go=reset]')
      await check('Dev Sharma')
      await page.getByText('Issued', { exact: true }).waitFor()
    }
    assert.deepEqual(errors, [])
    console.log('Passed', scenario, width, height)
    await page.close()
  }
} finally {
  await browser?.close()
  server.kill()
}
