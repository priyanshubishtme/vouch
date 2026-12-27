import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { review, interest } from './claims.js'

const lifetime = 30 * 60 * 1000
const sessions = new Map()
const attempts = new Map()
const token = () => randomBytes(32).toString('hex')
const hash = text => createHash('sha256').update(text).digest()

function bootstrap() {
  if (process.env.VOUCH_OFFICER_PASSWORD) return process.env.VOUCH_OFFICER_PASSWORD
  const path = '.env.officer'
  try {
    writeFileSync(path, 'VOUCH_OFFICER_PASSWORD=' + randomBytes(15).toString('base64url') + '\n',
      { flag: 'wx', mode: 0o600 })
    console.error('Officer password saved locally in .env.officer')
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  const pass = readFileSync(path, 'utf8').trim().split('=')[1]
  if (!pass) throw Error('Set VOUCH_OFFICER_PASSWORD before starting.')
  return pass
}

const credential = hash(bootstrap())

function fail(status, message) {
  throw Object.assign(Error(message), { status })
}

function login(input, address) {
  const now = Date.now()
  const history = (attempts.get(address) || []).filter(time => now - time < 60000)
  if (history.length >= 6) fail(429, 'Too many attempts. Try again in one minute.')
  if (!timingSafeEqual(hash(String(input.password)), credential) || input.id !== 'AR-01') {
    attempts.set(address, [...history, now])
    fail(401, 'Check your officer ID and password.')
  }
  attempts.delete(address)
  for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id)
  const id = token()
  sessions.set(id, now + lifetime)
  return id
}

const names = ['standard', 'large', 'recent', 'custom']
function* files(db) {
  for (const row of db.prepare('SELECT id, state FROM sessions').all()) {
    const state = JSON.parse(row.state)
    for (const name of names) {
      const card = state[name]
      if (card?.reference) yield { card, state, name, owner: row.id }
    }
  }
}

export function desk(db, input, req, res) {
  const session = req.headers.cookie?.match(/(?:^|; )officer=([a-f0-9]+)/)?.[1]
  const cookie = (value, seconds) => {
    res.setHeader('Set-Cookie', 'officer=' + value +
      '; Path=/desk; HttpOnly; SameSite=Strict; Max-Age=' + seconds +
      (req.socket.encrypted ? '; Secure' : ''))
  }
  if (input.action === 'login') {
    const next = login(input, req.socket.remoteAddress)
    sessions.delete(session)
    cookie(next, lifetime / 1000)
    return { authenticated: true }
  }
  if (input.action === 'logout') {
    sessions.delete(session)
    cookie('', 0)
    return { authenticated: false }
  }
  if (!(sessions.get(session) > Date.now())) {
    if (input.action === 'session') return { authenticated: false }
    fail(401, 'Please sign in to the officer desk.')
  }
  if (input.action === 'session') return { authenticated: true }
  if (input.action === 'queue') {
    return [...files(db)].map(({ card }) => {
      const { reference, policy, insured, status, due, amount, closed } = card
      return { reference, policy, insured, status, due, amount, closed }
    }).sort((a, b) => a.due - b.due)
  }

  const matches = [...files(db)].filter(item => item.card.reference === input.reference)
  if (matches.length !== 1) fail(404, 'File unavailable. Refresh your queue.')
  const { card, state, name, owner } = matches[0]
  if (input.action === 'open') return { ...card, interest: interest(card) }
  if (input.action !== 'review') fail(400, 'Unknown action.')
  if (input.status !== card.status) fail(409, 'This file has changed. Reopen it from your queue.')
  const updated = review(card, input)
  state[name] = updated
  db.prepare('UPDATE sessions SET state = ? WHERE id = ?').run(JSON.stringify(state), owner)
  return updated
}
