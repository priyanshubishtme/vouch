import { sign, verify } from 'node:crypto'
import { record, assemble } from './claim-core.js'
export { issue, money, interest, review } from './claim-core.js'

export function certificate(card, key, now = Date.now()) {
  const proof = record(card, now)
  const signature = sign(null, Buffer.from(JSON.stringify(proof)), key)
  return { proof, signature: signature.toString('base64') }
}

export function file(card, document, key, now = Date.now()) {
  const { proof, signature } = document || {}
  if (!proof || typeof signature !== 'string' ||
      !verify(null, Buffer.from(JSON.stringify(proof)), key, Buffer.from(signature, 'base64'))) {
    throw Error('Signature could not be verified. Use the original signed demo file.')
  }
  return assemble(card, document, now)
}
