import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { extname } from 'node:path'
import assert from 'node:assert/strict'

const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
}
const allowed = new Set(await readdir('dist'))
const server = createServer(async (req, res) => {
  const name = req.url.slice('/vouch/'.length) || 'index.html'
  if (!req.url.startsWith('/vouch/') || !allowed.has(name)) return res.writeHead(404).end()
  res.setHeader('Content-Type', types[extname(name)] || 'text/plain')
  res.end(await readFile('dist/' + name))
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const url = process.argv[2] || 'http://127.0.0.1:' + server.address().port + '/vouch/'
const browser = await chromium.launch()
const errors = []

async function exercise(width, height, scenario) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url())
  })
  page.on('console', message => {
    if (message.type() === 'error') console.error(message.text())
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await page.locator('.card-friend').isVisible(), false)
  await page.waitForSelector('.tour[data-step="1"]')
  await page.waitForSelector('.scene svg')
  assert.match(await page.innerText('#tour-next'), /Next/)
  assert.equal(await page.getAttribute('.tour','data-step'), '1')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.card-friend')
  if (width <= 1100) {
    await page.click('#menu')
    assert.equal(await page.getAttribute('#menu', 'aria-expanded'), 'true')
  }
  await page.click('[data-go=access]')
  assert.equal(await page.locator('.access svg').count(), 2)
  await page.click('.access [data-go=faq]')
  await page.click('.faq summary')
  await page.waitForSelector('.faq details[open] p')
  await page.click('dialog [data-go=access]')
  await page.click('.access [data-go=documents]')
  await page.waitForSelector('.guide-list')
  await page.click('dialog [data-go=start]')
  let alias
  async function credentials(username, create = false, password = 'practice12') {
    if (create) {
      await page.click('#signup-tab')
      await page.fill('[name=fullName]', 'Priya Singh')
    }
    if (create && username === 'first') {
      await page.click('#alias')
      alias = await page.inputValue('#identify [name=username]')
      assert.ok(alias.endsWith('@demo.invalid'))
    } else {
      await page.fill('#identify [name=username]', username === 'first' ? alias : username)
    }
    await page.fill('#identify [name=password]', password)
    if (create) await page.fill('[name=confirm]', password)
    await page.click('#identify button')
  }
  await credentials('first', true)
  await page.click('[data-go=agreement]')
  await page.check('#agree')
  await page.click('#save-agreement')
  await page.getByText('Acknowledged on', {exact: false}).waitFor()
  await page.keyboard.press('Escape')
  if (width <= 1100) await page.click('#menu')
  await page.click('nav [data-go=card]')
  await page.waitForSelector('#scenario')
  if (scenario === 'recent') {
    await page.selectOption('#scenario', scenario)
    await page.getByText('Life cover · 214788302').waitFor()
  }
  await page.click('dialog [data-go=start]')
  await page.fill('#claimant', 'Priya Singh')
  await page.click('.preflight summary')
  await page.getByText('Hospital records', { exact: true }).waitFor()
  if (scenario === 'standard') {
    const download = page.waitForEvent('download')
    await page.click('[data-go=download]')
    const file = await (await download).path()
    const proof = JSON.parse(await readFile(file, 'utf8'))
    proof.proof.name = 'Changed'
    await page.setInputFiles('#upload', {
      name: 'modified.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(proof))
    })
    await page.getByText('Signature could not be verified.', { exact: false }).waitFor()
    await page.setInputFiles('#upload', file)
  } else {
    await page.click('[data-go=submit]')
  }
  const ref = await page.innerText('#reference')
  assert.match(ref, /^VC-/)
  await page.keyboard.press('Escape')
  if (width <= 1100) await page.click('#menu')
  await page.click('nav a[href*="officer"]')
  await officerLogin(page)
  await page.selectOption('#sort', 'amount')
  await page.fill('#search', 'no-match')
  await page.waitForSelector('#files .empty')
  await page.fill('#search', ref)
  await page.click('[data-open="' + ref + '"]')
  await page.click('[data-action=refresh]')
  await page.waitForSelector('#files')
  assert.equal(await page.inputValue('#search'), ref)
  assert.equal(await page.inputValue('#sort'), 'amount')
  await page.click('[data-open="' + ref + '"]')
  if (width <= 800) {
    await page.click('.jump')
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
  }
  const sign = async decision => {
    await page.fill('[name=reason]', 'Fictional evidence reviewed')
    await page.fill('[name=signature]', 'Asha Rao')
    await page.check('.verify input')
    await page.click('[value=' + decision + ']')
    await page.waitForSelector('[value=' + decision + ']', { state: 'detached' })
  }
  if (scenario === 'recent') await sign('resolve')
  await sign('pay')
  await page.getByText('Simulated transfer', { exact: false }).waitFor()
  await page.click('header a.brand')
  if (width <= 1100) await page.click('#menu')
  await page.click('nav [data-go=track]')
  await page.waitForSelector('.receipt')
  assert.equal(await page.innerText('#reference'), ref)
  await page.click('dialog [data-go=ask]')
  await page.click('[data-question]')
  await page.waitForSelector('.answer')
  assert.match(await page.innerText('.answer'), /UPI-DEMO/)
  await page.click('.reply-action')
  assert.equal(await page.innerText('#reference'), ref)
  await page.keyboard.press('Escape')
  await page.click('#account')
  await page.click('#signout')
  await page.waitForSelector('#account:text("Sign in")')
  await page.click('#start')
  await page.waitForSelector('#identify')
  await credentials('first', false, 'incorrect')
  await page.getByText('Incorrect password.', {exact:false}).waitFor()
  await credentials('second', true)
  await page.waitForSelector('.certificate')
  assert.equal(await page.locator('.receipt').count(), 0)
  await page.keyboard.press('Escape')
  await page.click('#account')
  await page.click('#signout')
  await page.waitForSelector('#account:text("Sign in")')
  await page.click('#start')
  await credentials('first')
  await page.waitForSelector('.receipt')
  assert.equal(await page.innerText('#reference'), ref)
  await page.evaluate(() => { location.hash = 'home' })
  await page.reload()
  await page.waitForSelector('.tour[data-step="1"]')
  await page.close()
  console.log('Passed', scenario, width, url)
}

async function officerLogin(page) {
  await page.fill('#login [name=id]', 'AR-01')
  await page.fill('#login [name=password]', 'CardDesk!27')
  await page.click('#login button.primary')
}

async function purchase() {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(url)
    await page.click('#close')
    await page.click('.buy')
    await page.waitForSelector('.plans')
    assert.equal(await page.locator('.plans button').count(), 3)
    for (const [id, amount] of [['starter', '10,00,000'], ['custom', '25,00,000'], ['extended', '75,00,000']]) {
      await page.click('.plans [data-plan=' + id + ']')
      if (id === 'starter') {
        await page.click('#signup-tab')
        await page.fill('[name=fullName]', 'Riya Joshi')
        await page.fill('[name=username]', 'demo_user')
        for (const value of ['onlyletters', 'letters123']) {
          await page.fill('[name=password]', value)
          await page.fill('[name=confirm]', value)
          await page.click('#identify button')
          if (value === 'onlyletters') assert.match(await page.innerText('#identify [role=status]'), /letter and a number/)
        }
      }
      await page.fill('[name=insured]', 'Riya Joshi')
      await page.fill('[name=signature]', 'Riya Joshi')
      await page.check('[name=terms]')
      await page.click('#sale button')
      await page.waitForSelector('#scenario')
      assert.ok((await page.innerText('.cover-card')).includes(amount))
      if (id !== 'extended') await page.click('dialog [data-go=plans]')
    }
    await page.click('#back-account')
    await page.waitForSelector('.totals')
    assert.equal(await page.locator('.account-links [data-plan]').count(), 3)
    await page.click('.account-links [data-plan=extended]')
    await page.click('dialog [data-go=start]')
    await page.click('[data-go=submit]')
    await page.getByText('Enter your full name', { exact: false }).waitFor()
    await page.fill('#claimant', 'Ravi Joshi')
    await page.click('[data-go=submit]')
    await page.waitForSelector('#reference')
    assert.match(await page.innerText('dialog'), /Ravi Joshi/)
    await page.click('#back-account')
    await page.click('[data-reference]')
    await page.waitForSelector('#reference')
    console.log('Mobile sign-up validation, three purchases, filing and dashboard navigation passed')
  } finally {
    await page.close()
  }
}

async function freshVisitor() {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  try {
    await page.goto(url + 'officer.html')
    await page.click('#reveal')
    assert.equal(await page.getAttribute('#pass', 'type'), 'text')
    await page.click('#reveal')
    assert.equal(await page.getAttribute('#pass', 'type'), 'password')
    await page.fill('#login [name=id]', 'AR-01')
    await page.fill('#login [name=password]', 'incorrect')
    await page.click('#login button.primary')
    await page.getByText('Incorrect officer ID or password.').waitFor()
    assert.equal(await page.locator('#files').count(), 0)
    await officerLogin(page)
    await page.waitForSelector('#files .empty')
    assert.equal(await page.locator('[data-open]').count(), 0)
    await page.click('#logout')
    await page.waitForSelector('#login')
    await page.reload()
    await page.waitForSelector('#login')
    console.log('Fresh browser has an empty queue and can exit demo mode')
  } finally {
    await page.close()
  }
}

function checkPublishedFiles() {
  for (const file of allowed) {
    assert.ok(!file.startsWith('.env'))
    assert.ok(!file.includes('.sqlite'))
    assert.ok(!file.endsWith('.pem'))
    assert.notEqual(file, 'server.js')
    assert.notEqual(file, 'claims.js')
    assert.notEqual(file, 'package-lock.json')
  }
}

try {
  checkPublishedFiles()
  await Promise.all([
    freshVisitor(),
    purchase(),
    exercise(1366, 768, 'standard'),
    exercise(390, 844, 'recent')
  ])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
