import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const url = process.argv[2] || 'http://127.0.0.1:4177/'
const browser = await chromium.launch()
const errors = []

async function exercise(width, height) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForSelector('.tour[data-step="1"]')
  assert.equal(await page.locator('#home').isVisible(), false)
  for (let i = 1; i <= 5; i++) {
    await page.click('#tour-next')
    await page.waitForSelector('.tour[data-step="' + (i + 1) + '"]')
  }
  assert.match(await page.innerText('#tour-next'), /Finish/)
  await page.click('#tour-next')
  await page.waitForSelector('#home')
  await page.evaluate(() => { location.hash = 'home' })
  await page.reload()
  await page.waitForSelector('.tour[data-step="1"]')
  await page.keyboard.press('Escape')
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 1000))
  const open = () => page.locator('#home [data-go=tour]:visible').evaluate(el => el.click())
  const step = async number => {
    assert.equal(await page.getAttribute('.tour', 'data-step'), String(number))
    assert.equal(await page.locator('dialog button:visible').count(), 2)
    assert.ok(await page.locator('dialog').evaluate(d =>
      d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight + 1))
    assert.equal(await page.locator('.segments .filled').count(), number - 1)
  }

  await open()
  await step(1)
  await page.clock.fastForward(3000)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(18000)
  await step(1)
  await page.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.fastForward(4000)
  await step(2)
  assert.equal(await page.locator('.scene .lens').count(), 1)
  for (const index of [3, 4, 5, 6]) {
    await page.clock.fastForward(7000)
    await step(index)
  }
  await page.clock.fastForward(7000)
  assert.equal(await page.locator('dialog').isVisible(), false)

  await open()
  await page.clock.fastForward(3500)
  await page.keyboard.press('Escape')
  await open()
  await page.clock.fastForward(4000)
  await step(1)
  await page.clock.fastForward(3000)
  await step(2)
  await page.close()
  console.log('Autoplay, background suspension, finish and restart OK', width)
}

try {
  await Promise.all([exercise(320, 640), exercise(1366, 768)])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
