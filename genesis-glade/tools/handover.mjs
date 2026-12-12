// Offline preflight. Never deployed, never sends a network request or mutates a life.
import { verify } from './archive.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export function readiness(snapshot, replica) {
  const { id, born, seq, count } = verify(snapshot)
  assert(
    id === '0eb029b5-d07c-46ec-a042-747cf231358d' && born === 1797059929454,
    'Wrong Glade identity',
  )
  assert(
    replica.ok &&
      replica.id === id &&
      replica.born === born &&
      replica.seq === seq &&
      replica.replica === seq,
    'Replica mismatch',
  )
  const state = snapshot.state
  assert(
    !state.paused &&
      !state.issue &&
      state.due &&
      state.name &&
      state.identity &&
      count > 1,
    'Clock or identity needs review',
  )
  const actions = snapshot.events.filter(
    (e) =>
      e.type === 'decision' && e.audit?.trigger === 'alarm' && e.audit.model,
  )
  assert.equal(actions.length, count)
  const outputs = actions.flatMap((e) => [
    e.decision,
    ...(e.decision.pages || []),
  ])
  return {
    diary: outputs.some(
      (d) =>
        d.kind === 'diary' && typeof d.content === 'string' && d.content.trim(),
    ),
    creation: outputs.some(
      (d) =>
        ['write', 'art', 'music', 'code', 'model', 'invention'].includes(
          d.kind,
        ) && d.content,
    ),
    expansionRequest: actions.some((e) => e.decision.kind === 'request'),
    expansionReceived: actions.some(
      (e) =>
        e.decision.kind === 'request' &&
        snapshot.events.some(
          (r) =>
            r.type === 'resolved' &&
            r.request === e.id &&
            r.status === 'approved' &&
            r.module,
        ),
    ),
    appearance: actions.some((e) => e.decision.kind === 'style'),
  }
}
// Verify an independently recovered plaintext copy of the private Genesis One
// export before the operator considers suspending its inference.
export function checkPredecessor(exported, recovered, head) {
  assert.deepEqual(recovered, exported)
  const { world, alarm } = recovered
  assert(
    world?.born && world.born === head.born && world.name === head.name,
    'Predecessor mismatch',
  )
  assert(
    Object.hasOwn(world, 'memory') &&
      typeof world.memory === 'string' &&
      !world.lease,
    'Need private state at a stable boundary',
  )
  assert(
    !Object.hasOwn(world, 'serverTime'),
    'A public projection cannot be a backup',
  )
  assert(
    world.totalCalls === head.totalCalls &&
      world.successfulDecisions === head.successfulDecisions,
    'Predecessor advanced',
  )
  assert(
    Array.isArray(world.journal) &&
      Array.isArray(world.inferenceAudit) &&
      world.budget,
    'Incomplete state',
  )
  assert(
    Object.hasOwn(recovered, 'account-quota') && Number.isFinite(alarm),
    'Missing quota record or alarm',
  )
  return createHash('sha256').update(JSON.stringify(recovered)).digest('hex')
}
