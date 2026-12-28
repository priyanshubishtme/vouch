import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { generateKeyPairSync, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { file, certificate } from './claims.js'
import { desk } from './officer.js'
import { customer } from './customer.js'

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
  ['/plans.js', ['text/javascript', 'plans.js']],
  ['/account.js', ['text/javascript', 'public/account.js']],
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
  ...['fraunces', 'dm-sans'].map(name => ['/' + name + '.woff2',
    ['font/woff2', 'node_modules/@fontsource-variable/' + name + '/files/' + name + '-latin-wght-normal.woff2']]),
  ['/nunito.woff2', ['font/woff2', 'node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2']],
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
  const scoped = /^[0-9a-f]{64}$/.test(input.workspace)
  if (scoped) session = 'profile:' + input.workspace
  const stored = session && get.get(session)
  const id = stored || scoped ? session : randomUUID()
  if (!stored && !scoped) res.setHeader('Set-Cookie', 'vouch=' + id + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800')
  const cases = stored ? JSON.parse(stored.state) : { current: 'standard' }
  return customer(cases, input, {
    sample: card => certificate(card, keys.secret),
    submit: (card, document) => file(card, document, keys.pub)
  }, updated => save.run(id, JSON.stringify(updated)))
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
