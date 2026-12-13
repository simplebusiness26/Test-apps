// Private, offline operations only. No Cloudflare or GitHub credentials.
import { readFileSync, writeFileSync } from 'node:fs'
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  createHash,
} from 'node:crypto'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const tag = Buffer.from('GladeArchive01')
const derive = (key, salt) => hkdfSync('sha256', key, salt, tag, 32)
export function verify({ state: s, events }) {
  assert(s?.id && s.born && s.schema && !s.lease, 'Incomplete or busy snapshot')
  assert.equal(s.seq, events.length)
  assert.equal(events[0].type, 'birth')
  let life = events[0].life,
    born = events[0].at
  let count = 0,
    previous = null
  const fingerprint = (memory) =>
    createHash('sha256')
      .update(life + memory)
      .digest('hex')
      .slice(0, 20)
  for (let i = 0; i < events.length; i++) {
    const row = events[i]
    assert.equal(row.id, i + 1)
    if (row.type === 'succession') {
      assert.equal(row.death.id, life)
      assert.notEqual(row.life, life)
      assert(row.at >= row.death.end)
      life = row.life
      born = row.at
      previous = null
      count = 0
    }
    assert.equal(row.life, life)
    if (row.audit)
      assert(row.audit.memoryIn === previous, 'Memory handover mismatch')
    if (row.type === 'decision') {
      count++
      previous = fingerprint(row.decision.memory)
      assert(row.audit.memoryOut === previous, 'Memory checksum mismatch')
    }
  }
  assert.equal(life, s.id)
  assert.equal(born, s.born)
  assert.equal(s.count, count)
  assert(
    !previous || fingerprint(s.memory) === previous,
    'Last memory mismatch',
  )
  return { id: s.id, born: s.born, seq: s.seq, count }
}
export function seal(data, key) {
  verify(data)
  const salt = randomBytes(16),
    iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', derive(key, salt), iv)
  cipher.setAAD(tag)
  const body = Buffer.concat([
    cipher.update(JSON.stringify(data)),
    cipher.final(),
  ])
  return Buffer.concat([tag, salt, iv, body, cipher.getAuthTag()])
}
export function unseal(buffer, key) {
  const start = tag.length
  assert(buffer.subarray(0, start).equals(tag), 'Wrong file')
  const d = createDecipheriv(
    'aes-256-gcm',
    derive(key, buffer.subarray(start, start + 16)),
    buffer.subarray(start + 16, start + 28),
  )
  d.setAAD(tag)
  d.setAuthTag(buffer.subarray(-16))
  const data = JSON.parse(
    Buffer.concat([d.update(buffer.subarray(start + 28, -16)), d.final()]),
  )
  verify(data)
  return data
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [op, credentials, input, output] = process.argv.slice(2)
  assert(
    ['open', 'check', 'save'].includes(op),
    'Choose check, save or open. Provide the private key file, input and optional new output path.',
  )
  const secret = readFileSync(credentials, 'utf8').match(/^[a-f0-9]{64}$/m)?.[0]
  assert(secret, 'Key missing')
  const key = Buffer.from(secret, 'hex')
  let data
  if (op === 'save') {
    data = JSON.parse(readFileSync(input))
    const packed = seal(data, key)
    assert.deepEqual(unseal(packed, key), data)
    writeFileSync(output, packed, { flag: 'wx', mode: 0o600 })
  } else {
    data = unseal(readFileSync(input), key)
    if (op === 'open')
      writeFileSync(output, JSON.stringify(data), { flag: 'wx', mode: 0o600 })
  }
  console.log(verify(data))
}
