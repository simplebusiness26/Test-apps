import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { writeFileSync } from 'node:fs'
import { inhabitant } from '../public/rig.mjs'
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer()
    this.onloadend?.()
  }
  async readAsDataURL(b) {
    this.result =
      'data:' +
      b.type +
      ';base64,' +
      Buffer.from(await b.arrayBuffer()).toString('base64')
    this.onloadend?.()
  }
}
const { rig, pose } = inhabitant({}, Number(process.argv[2] || 1))
const clips = []
for (const [kind, seconds] of Object.entries({
  observe: 5,
  walk: 1.778,
  run: 1.622,
  sit: 4,
  sleep: 4.05,
  art: 3.142,
  music: 3.142,
  code: 3.142,
  write: 3.142,
})) {
  const keys = [],
    times = []
  rig.traverse((o) => {
    if (o.isGroup || o.name === 'Yawn')
      for (const k of ['position', 'quaternion', 'scale']) keys.push([o, k, []])
  })
  const frames = Math.round(seconds * 24)
  for (let n = 0; n <= frames; n++) {
    let t = (seconds * n) / frames
    pose(t, kind)
    times.push(t)
    for (const [o, k, array] of keys) array.push(...o[k].toArray())
  }
  // Include constant tracks on the joints that carry the sitting and sleeping poses.
  const tracks = keys
    .filter(
      ([o, k, v]) =>
        o.name !== 'Glade' &&
        (k !== 'position' || /^(Hips|Chest|Ankle|Brow)/.test(o.name)) &&
        (k !== 'scale' || /^(Seat|Eye|Lash|Yawn|Chest)/.test(o.name)),
    )
    .map(([o, k, v]) => {
      let N = k === 'quaternion' ? 4 : 3
      for (let i = frames - 5; i <= frames; i++)
        for (let j = 0; j < N; j++) {
          const u = (i - (frames - 5)) / 5
          v[i * N + j] = v[i * N + j] * (1 - u) + v[j] * u
        }
      if (N === 4)
        for (let i = frames - 5; i <= frames; i++)
          new T.Quaternion()
            .fromArray(v, i * 4)
            .normalize()
            .toArray(v, i * 4)
      return new (N === 4 ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack)(
        o.name + '.' + k,
        times,
        v,
      ).optimize()
    })
  clips.push(new T.AnimationClip(kind, seconds, tracks))
}
pose(0)
const file = await new GLTFExporter().parseAsync(rig, {
  binary: true,
  animations: clips,
  onlyVisible: false,
})
writeFileSync(
  process.argv[2] === '2' ? 'assets/East.glb' : 'assets/Glade.glb',
  Buffer.from(file),
)
console.log(
  file.byteLength,
  clips.map((c) => [c.name, c.tracks.length]),
)
