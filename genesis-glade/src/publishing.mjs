import { website } from '../public/site.mjs'
import { check } from './tools.mjs'
export function renderRelease(row, life) {
  check(row?.life === life, 'unknown_ref')
  const d = row.decision
  const builds = [d, row.recovered, ...(d?.pages || [])].filter(
    (x) =>
      x?.kind === 'develop' &&
      x.share === true &&
      x.content?.result?.status === 'ran' &&
      x.content.result.pages?.length,
  )
  check(builds.length === 1, 'permissions')
  return website(builds[0].content.result.pages)
}
export async function releaseSite(tx, v, b, key) {
  const ref = b.ref
  check(
    b.life === v.id &&
      Number.isSafeInteger(ref) &&
      ref > 0 &&
      ref <= v.seq &&
      typeof b.publish === 'boolean',
    'invalid',
  )
  const name = 'site1:' + ref
  const exists = !!(await tx.get(name))
  check(b.publish !== exists, 'invalid')
  if (b.publish) await tx.put(name, renderRelease(await tx.get(key(ref)), v.id))
  else await tx.delete(name)
  v.hosted = b.publish
    ? [...(v.hosted || []), ref]
    : (v.hosted || []).filter((x) => x !== ref)
  check(v.hosted.length <= 32, 'request_limit')
  return { type: b.publish ? 'site_published' : 'site_withdrawn', ref }
}
