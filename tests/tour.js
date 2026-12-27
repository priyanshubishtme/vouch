import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const url = process.argv[2] || 'http://127.0.0.1:4177/'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 360, height: 740 } })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.setDefaultTimeout(5000)

async function step(number) {
  assert.equal(await page.getAttribute('.tour', 'data-step'), String(number))
}

async function settle() {
  await page.clock.runFor(500)
}

try {
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.clock.install()
  const now = Date.now()
  await page.clock.pauseAt(new Date(now + 1000))
  await page.locator('#home [data-go=tour]:visible').evaluate(el => el.click())
  await settle()
  await step(1)
  assert.match(await page.innerText('#pause'), /Play/)

  // Waiting longer than a complete scene must not start the tour.
  await page.clock.fastForward(20000)
  await step(1)
  await page.locator('#pause').evaluate(el => el.click())
  await page.clock.fastForward(6000)
  await step(1)
  await page.locator('#pause').evaluate(el => el.click())
  await page.clock.fastForward(16000)
  await step(1)

  // Resume uses the unplayed portion of the scene.
  await page.locator('#pause').evaluate(el => el.click())
  await page.clock.fastForward(5600)
  await step(2)
  assert.equal(await page.locator('.scene .lens').count(), 1)
  assert.equal(await page.locator('.scene .handwriting').count(), 1)
  await page.keyboard.press('ArrowRight')
  await step(3)
  await page.keyboard.press('ArrowLeft')
  await step(2)
  for (const number of [3, 4, 5, 6]) {
    await page.clock.fastForward(11600)
    await step(number)
  }
  await page.clock.fastForward(30000)
  await step(6)
  assert.match(await page.innerText('#pause'), /Replay/)
  await page.locator('#pause').evaluate(el => el.click())
  await step(1)
  await page.keyboard.press('Escape')
  await settle()
  assert.equal(await page.locator('dialog').isVisible(), false)

  // Reopening must not inherit timers or key handlers from a closed tour.
  await page.locator('#home [data-go=tour]:visible').evaluate(el => el.click())
  await settle()
  await page.clock.fastForward(24000)
  await step(1)
  await page.keyboard.press('ArrowRight')
  await step(2)
  assert.deepEqual(errors, [])
  console.log('Tour timing, manual controls, replay and reopen OK', url)
} finally {
  await browser.close()
}
