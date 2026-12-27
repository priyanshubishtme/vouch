import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { generateKeyPairSync, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { issue, file, interest, certificate } from './claims.js'
import { desk } from './officer.js'
import { answer } from './assistant.js'
import { preparePolicy } from './issuance.js'

const db = new DatabaseSync(process.env.VOUCH_DB || 'demo.sqlite')
db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, state TEXT);
  CREATE TABLE IF NOT EXISTS registry (secret TEXT, pub TEXT);
`)
let keys = db.prepare('SELECT * FROM registry').get()
if (!keys) {
  const pair = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  })
  keys = { secret: pair.privateKey, pub: pair.publicKey }
  db.prepare('INSERT INTO registry VALUES (?, ?)').run(keys.secret, keys.pub)
}

const get = db.prepare('SELECT state FROM sessions WHERE id = ?')
const save = db.prepare('INSERT OR REPLACE INTO sessions VALUES (?, ?)')
const assets = new Map([
  ['/figures.js', ['text/javascript', 'public/figures.js']],
  ['/walkthrough.js', ['text/javascript', 'public/walkthrough.js']],
  ['/theme.css', ['text/css', 'public/theme.css']],
  ['/officer', ['text/html', 'public/officer.html']],
  ['/officer.js', ['text/javascript', 'public/officer.js']],
  ['/officer.css', ['text/css', 'public/officer.css']],
  ['/assistant-ui.js', ['text/javascript', 'public/assistant-ui.js']],
  ['/workspace.css', ['text/css', 'public/workspace.css']],
  ['/studio.js', ['text/javascript', 'public/studio.js']],
  ['/desk.css', ['text/css', 'public/desk.css']],
  ['/', ['text/html', 'public/index.html']],
  ['/style.css', ['text/css', 'public/style.css']],
  ['/app.js', ['text/javascript', 'public/app.js']],
  ['/sale.js', ['text/javascript', 'public/sale.js']],
  ['/kitten.png', ['image/png', 'public/kitten.png']],
  ['/mono.woff2', ['font/woff2', 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2']],
])

async function bodyOf(req) {
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json')
    throw Error('Expected a JSON request.')
  let data = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    data += chunk
    if (data.length > 8192) throw Error('File too large.')
  }
  return JSON.parse(data)
}

function dispatch(input, session, res) {
  const stored = session && get.get(session)
  const id = stored ? session : randomUUID()
  if (!stored) res.setHeader('Set-Cookie', 'vouch=' + id + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800')
  const cases = stored ? JSON.parse(stored.state) : { current: 'standard' }
  const { action, scenario } = input
  if (action === 'review') throw Object.assign(Error('Officer sign-in required.'), { status: 403 })
  if (action === 'lookup') {
    const match = ['standard', 'large', 'recent', 'custom'].find(key =>
      cases[key]?.reference && cases[key].reference === String(input.reference).trim().toUpperCase())
    if (!match) throw Error('No matching claim in this browser. Check your reference.')
    cases.current = match
  }
  if (action === 'switch') {
    if (!['standard', 'recent', 'large'].includes(scenario) && !(scenario === 'custom' && cases.custom))
      throw Error('Unknown policy.')
    cases.current = scenario
  }
  if (action === 'issue') {
    if (cases.custom) throw Error('A custom policy already exists in this demo.')
    cases.custom = preparePolicy(issue('standard'), input)
    cases.original = cases.custom
    cases.current = 'custom'
  }
  const name = cases.current
  let card = cases[name] ?? issue(name)
  if (!['load', 'lookup', 'switch', 'issue'].includes(action) && input.policy !== card.policy)
    throw Error('Policy changed. Reload the page.')
  switch (action) {
    case 'issue':
    case 'switch':
    case 'load':
    case 'lookup':
      break
    case 'reset':
      card = name === 'custom' ? cases.original : issue(name)
      break
    case 'sample':
      return certificate(card, keys.secret)
    case 'submit':
      card = file(card, input.document, keys.pub)
      break
    case 'ask':
      return { reply: answer(card, String(input.question).slice(0, 300)) }
    default:
      throw Error('Unknown action.')
  }
  cases[name] = card
  save.run(id, JSON.stringify(cases))
  const filedClaims = ['standard', 'recent', 'large', 'custom'].flatMap(key => {
    const entry = cases[key]
    return entry?.reference ? [{ reference: entry.reference, status: entry.status, policy: entry.policy }] : []
  })
  return { ...card, interest: interest(card), hasCustom: Boolean(cases.custom), filedClaims }
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
  if (req.url === '/api' || req.url === '/desk') {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    try {
      const input = await bodyOf(req)
      if (req.url === '/desk') {
        res.end(JSON.stringify(desk(db, input, req, res)))
        return
      }
      const session = req.headers.cookie?.match(/(?:^|; )vouch=([a-f0-9-]+)/)?.[1]
      res.end(JSON.stringify(dispatch(input, session, res)))
    } catch (error) {
      res.writeHead(error.status || 400)
      res.end(JSON.stringify({ error: error.constructor === Error ? error.message : 'Invalid input.' }))
    }
    return
  }

  const asset = assets.get(req.url.split('?')[0])
  if (asset) {
    try {
      const data = await readFile(asset[1])
      res.writeHead(200, { 'Content-Type': asset[0] })
      res.end(data)
      return
    } catch {
      console.error('Missing asset', asset[1])
    }
  }
  res.writeHead(404).end()
})

const port = Number(process.env.PORT || 4177)
server.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.log('Vouch listening on port', server.address().port)
})

