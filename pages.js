// GitHub Pages runs only the fictional walkthrough. No keys or accounts
// from the server are used. This adapter keeps each browser's demo separate.
import { customer } from './customer.js'
import { record, assemble, review, interest } from './claim-core.js'

const storageKey = 'vouch:ideationx:claims:1'
const roleKey = 'vouch:ideationx:officer:v2'
const active = () => Number(sessionStorage.getItem(roleKey)) > Date.now()
const names = ['standard', 'recent', 'large', 'custom']
const encode = proof => new TextEncoder().encode(JSON.stringify(proof))
const algorithm = { name: 'ECDSA', hash: 'SHA-256' }
let keyPair

async function openRegistry() {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('vouch-demo-registry', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('registry')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const fresh = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('registry', 'readwrite')
    const store = transaction.objectStore('registry')
    const request = store.get('demo')
    request.onsuccess = () => {
      if (!request.result) store.put(fresh, 'demo')
    }
    transaction.oncomplete = () => {
      db.close()
      resolve(request.result || fresh)
    }
    transaction.onabort = () => reject(transaction.error)
  })
}

async function sample(card) {
  const keys = await (keyPair ??= openRegistry())
  const proof = record(card, Date.now())
  const bytes = await crypto.subtle.sign(algorithm, keys.privateKey, encode(proof))
  return { proof, signature: btoa(String.fromCharCode(...new Uint8Array(bytes))) }
}

async function verify(document) {
  const keys = await (keyPair ??= openRegistry())
  try {
    const bytes = Uint8Array.from(atob(document.signature), char => char.charCodeAt(0))
    const valid = await crypto.subtle.verify(algorithm, keys.publicKey, bytes, encode(document.proof))
    if (valid) return
  } catch {
    // A malformed signature is rejected in the same way as an altered file.
  }
  throw Error('Signature could not be verified. Download a fresh sample in this browser.')
}

function load() {
  return JSON.parse(localStorage.getItem(storageKey)) || { current: 'standard' }
}

function persist(state) {
  localStorage.setItem(storageKey, JSON.stringify(state))
}

export async function previewCustomer(input) {
  if (input.action === 'submit') await verify(input.document)
  return customer(load(), input, { sample, submit: assemble }, persist)
}

export function previewDesk(action, data) {
  if (action === 'session') return { authenticated: active() }
  if (action === 'login') {
    // Public training credentials only. Server authentication stays separate.
    if (data.id?.trim() !== 'AR-01' || data.password !== 'CardDesk!27')
      throw Error('Incorrect officer ID or password.')
    sessionStorage.setItem(roleKey, String(Date.now() + 30 * 60000))
    return { authenticated: true }
  }
  if (action === 'logout') {
    sessionStorage.removeItem(roleKey)
    return { authenticated: false }
  }
  if (!active()) throw Error('Session expired. Sign in again.')
  const state = load()
  const list = names.map(name => state[name]).filter(card => card?.reference)
  if (action === 'queue') return list.sort((a, b) => a.due - b.due)
  const card = list.find(item => item.reference === data.reference)
  if (!card) throw Error('File unavailable. Refresh your queue.')
  if (action === 'open') return { ...card, interest: interest(card) }
  if (action !== 'review') throw Error('Unknown action.')
  if (data.status !== card.status) throw Error('File changed. Reopen it from the queue.')
  const result = review(card, data)
  state[card.scenario] = result
  persist(state)
  return result
}
