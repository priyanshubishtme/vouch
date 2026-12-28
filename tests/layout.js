import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: '0', HOST: '127.0.0.1', VOUCH_DB: ':memory:' }
})

const [line] = await once(server.stdout, 'data')
const port = line.toString().trim().split(' ').at(-1)
const url = 'http://127.0.0.1:' + port
let browser

async function checkWidth(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.goto(url)
  if (await page.locator('.tour').count()) await page.click('#close')
  await page.locator('.card-friend').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  if (width <= 760) {
    assert.equal(await page.locator('#guide .sticky').evaluate(el => getComputedStyle(el).position), 'static')
  }
  const headline = await page.locator('h1').boundingBox()
  const mascot = await page.locator('.card-friend').boundingBox()
  const bubble = await page.locator('.bubble').boundingBox()
  assert.ok(mascot.width > 200)
  assert.ok(mascot.x >= headline.x + headline.width ||
    mascot.y >= headline.y + headline.height, 'Mascot overlaps title')
  assert.ok(bubble.y + bubble.height < mascot.y + mascot.height * .06, 'Bubble covers mascot')

  await page.click('.bubble')
  await page.waitForSelector('#chat')
  await page.waitForSelector('.portrait svg')
  await page.fill('#chat input', 'How much is the payout?')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.question')
  const expected = await page.locator('#account').innerText() === 'Sign in' ? /Sign in/ : /25,00,000/
  assert.match(await page.innerText('.answer'), expected)
  await page.keyboard.press('Escape')
  if (width <= 1100) {
    assert.equal(await page.locator('nav').isVisible(), false)
    await page.click('#menu')
    await page.keyboard.press('Escape')
    assert.equal(await page.getAttribute('#menu', 'aria-expanded'), 'false')
    await page.click('#menu')
    for (const item of await page.locator('nav > *').all()) {
      const target = await item.boundingBox()
      assert.ok(target.height >= 44 && target.x >= 0 && target.x + target.width <= width)
    }
  }
  await page.click('nav [data-go=card]')
  if (await page.locator('#identify').isVisible()) {
    await page.click('#signup-tab')
    await page.fill('[name=fullName]', 'Priya Singh')
    await page.fill('[name=username]', 'tester')
    await page.fill('[name=password]', 'practice12')
    await page.fill('[name=confirm]', 'practice12')
    await page.click('#identify button')
  }
  await page.waitForSelector('.ticket')
  assert.ok(await page.locator('dialog').evaluate(d => d.scrollWidth <= d.clientWidth))
  await page.keyboard.press('Escape')
  await page.click('#home [data-go=tour]:visible')
  await page.waitForSelector('.tour[data-step="1"]')
  assert.equal(await page.locator('dialog article button').count(), 1)
  assert.ok(await page.locator('dialog').evaluate(d => d.scrollWidth <= d.clientWidth))
  await page.keyboard.press('Escape')
  console.log('Layout OK', width, height)
}

async function checkScroll(page) {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(url)
  await page.click('a[href="#guide"]')
  const print = page.locator('claim-print')
  for (const index of [0, 1, 2]) {
    await page.locator('.steps article').nth(index).evaluate(node =>
      node.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForSelector('claim-print[data-page="' + index + '"]')
    assert.equal(await print.getAttribute('data-page'), String(index))
  }
  const animation = await page.locator('.card-friend .wave').evaluate(el => getComputedStyle(el).animationName)
  assert.equal(animation, 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
  await page.waitForFunction(() => {
    const stage = document.querySelector('.stage')
    return parseFloat(stage.style.getPropertyValue('--drift')) > 0
  })
  console.log('Scroll story OK')
}

async function checkKeyboard(page) {
  await page.goto(url)
  if (await page.locator('.tour').count()) await page.click('#close')
  await page.locator('.card-friend').waitFor()
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('.skip').evaluate(el => el === document.activeElement), true)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#title')
  assert.equal(await page.innerText('#title'), 'Start a claim')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#start').evaluate(el => el === document.activeElement), true)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#chat input')
  await page.fill('#chat input', '   ')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role=alert]:not(:empty)')
  assert.equal(await page.locator('.question').count(), 0)
  await page.fill('#chat input', 'Who is the nominee?')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.question')
  assert.match(await page.innerText('.answer'), /Meera Sharma/)
  await page.keyboard.press('Escape')
  console.log('Keyboard navigation and chat recovery OK')
}

async function checkDictation(browser, mode) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(4000)
  await page.addInitScript(mode => {
    // Synthetic speech events exercise the UI without requesting device access.
    window.webkitSpeechRecognition = undefined
    window.SpeechRecognition = mode === 'unsupported' ? undefined : class {
      start() {
        if (mode === 'denied') return this.onerror({ error: 'not-allowed' })
        this.onresult({ results: [[{ transcript: 'Who is the nominee?' }]] })
      }
      stop() { this.onend() }
      abort() { window.stopped = true }
    }
  }, mode)
  await page.goto(url)
  await page.click('#close')
  await page.click('.bubble')
  await page.click('#mic')
  if (mode === 'success') {
    assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'true')
    await page.click('#mic')
    assert.equal(await page.inputValue('#chat input'), 'Who is the nominee?')
    assert.equal(await page.locator('.question').count(), 0)
    await page.fill('#chat input', 'Who is the nominee beneficiary?')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.answer')
    assert.match(await page.innerText('.answer'), /Sign in/)
    assert.doesNotMatch(await page.innerText('.answer'), /Meera Sharma/)
    await page.click('#mic')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => window.stopped)
  } else {
    assert.match(await page.innerText('#dictation'), /denied|unavailable/)
    assert.ok(await page.locator('#chat input').isEditable())
  }
  await page.close()
  console.log('Dictation UI OK', mode)
}

async function checkPrint(page) {
  await page.goto(url)
  await page.click('header [data-go=card]')
  await page.click('dialog details summary')
  await page.emulateMedia({ media: 'print', reducedMotion: 'reduce' })
  assert.equal(await page.locator('main').isVisible(), false)
  assert.equal(await page.locator('dialog .primary').isVisible(), false)
  assert.equal(await page.locator('.ticket').isVisible(), true)
  const pdf = await page.pdf({ format: 'A4' })
  assert.equal(pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length, 1)
  console.log('Single-page Claim Card OK')
}

try {
  browser = await chromium.launch()
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(4000)
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  page.on('response', response => {
    if (!response.ok()) failures.push(response.url())
  })
  for (const [width, height] of [
    [320, 640], [390, 844], [600, 800], [768, 1024],
    [1024, 768], [1280, 720], [1440, 900], [1920, 1080]
  ]) await checkWidth(page, width, height)
  await checkScroll(page)
  await checkKeyboard(page)
  await checkPrint(page)
  for (const mode of ['success', 'denied', 'unsupported']) await checkDictation(browser, mode)
  assert.deepEqual(failures, [])
} finally {
  await browser?.close()
  server.kill()
}
