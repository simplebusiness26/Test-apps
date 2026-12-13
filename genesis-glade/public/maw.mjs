import * as T from 'three'
import { inhabitant } from './rig.mjs'

// A local rehearsal. No requests, mutations, or autonomous events.
export function rehearsal(renderer, state, synchronized = false) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.05, 55)
  scene.background = new T.Color(0x122433)
  scene.fog = new T.FogExp2(0x172c39, 0.084)
  const root = new T.Group(),
    head = new T.Group(),
    jaw = new T.Group()
  scene.add(root)
  root.add(head)
  head.add(jaw)
  const skin = new T.MeshStandardMaterial({
    color: 0x192033,
    roughness: 0.46,
    metalness: 0.45,
    flatShading: true,
  })
  const ivory = new T.MeshStandardMaterial({ color: 0xede3bd })
  const ember = new T.MeshBasicMaterial({ color: 0xff6638 })
  const black = new T.MeshStandardMaterial({ color: 0x080714 })
  const ball = new T.IcosahedronGeometry(1, 1),
    spike = new T.ConeGeometry(1, 1, 7)
  function part(parent, geo, material, x, y, z, w, h, d) {
    const mesh = new T.Mesh(geo, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  const floor = part(scene, new T.PlaneGeometry(70, 70), skin, 0, 0, 0, 1, 1, 1)
  floor.rotation.x = -Math.PI / 2
  const sky = new T.HemisphereLight(0xc6ffff, 0x583345, 1.6)
  const moon = new T.DirectionalLight(0x74daff, 5)
  moon.position.set(-4, 4, -3)
  const flame = new T.PointLight(0xff4716, 12, 8)
  flame.position.set(0, 1, 1.4)
  scene.add(moon, sky, flame)
  const legs = []
  for (let i = 0; i < 92; i++) {
    const x = (i % 2 ? 1 : -1) * (4.4 + Math.abs(Math.sin(i * 71)) * 6),
      z = 4 - ((i * 37) % 42)
    part(scene, spike, skin, x, 2, z, 0.6, 7 + (i % 5), 0.6)
  }
  part(root, ball, skin, 0, 2, -1, 1.5, 1.9, 1.7)
  part(head, ball, skin, 0, 0.51, 0, 1.16, 0.68, 1.12)
  part(head, ball, black, 0, 0.15, 0.05, 1.04, 0.33, 1)
  part(jaw, ball, skin, 0, -0.14, 0.68, 1.06, 0.27, 1.07)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const horn = part(
        head,
        spike,
        skin,
        sign * (0.38 + i * 0.24),
        1.45 - i * 0.18,
        -0.18,
        0.24,
        2.35 - i * 0.19,
        0.35,
      )
      horn.rotation.z = -sign * (0.13 + i * 0.27)
      horn.rotation.x = -0.3
    }
    for (let i = 0; i < 3; i++) {
      const eye = part(
        head,
        ball,
        ember,
        sign * (0.34 + i * 0.235),
        0.58 + i * 0.1,
        0.98 - i * 0.12,
        0.15,
        0.056,
        0.078,
      )
      eye.rotation.z = sign * 0.32
    }
    for (let i = 0; i < 3; i++) {
      const leg = part(
        root,
        spike,
        skin,
        sign * (1.5 + i * 0.25),
        1.36,
        -i * 0.83,
        0.46,
        3.48,
        0.48,
      )
      legs.push({ leg, sign, i })
      leg.rotation.z = Math.PI + sign * 0.42
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.15,
      z = Math.sqrt(1 - x * x)
    part(
      head,
      spike,
      ivory,
      x,
      -0.15,
      z,
      0.088,
      i % 3 ? 0.39 : 0.65,
      0.085,
    ).rotation.z = Math.PI
    part(jaw, spike, ivory, x, 0.12, z + 0.68, 0.08, 0.35, 0.08)
  }
  jaw.position.set(0, -0.1, -0.68)
  const actor = inhabitant(state.look, state.slot)
  scene.add(actor.rig)
  const scar = new T.Group()
  scene.add(scar)
  for (let i = 0; i < 3; i++) {
    const cut = part(
      scar,
      new T.BoxGeometry(1, 1, 1),
      ember,
      (i - 1) * 0.45,
      0.017,
      0.28,
      0.078,
      0.02,
      2.2 - i * 0.19,
    )
    cut.rotation.y = 0.4
  }
  for (let i = 0; i < 25; i++)
    part(
      scar,
      ball,
      black,
      1.3 * Math.cos(i * 3.1),
      0,
      1.3 * Math.sin(i * 3.1),
      0.2,
      0.14 + (i % 4) * 0.1,
      0.24,
    )
  const embers = Array.from({ length: 42 }, (_, i) =>
    part(scene, ball, i % 3 ? ember : black, 0, 0, 0, 0.023, 0.038, 0.023),
  )
  const witness = state.other && inhabitant(state.other.look, state.other.slot)
  if (witness) scene.add(witness.rig)
  const smooth = T.MathUtils.smoothstep
  const start = synchronized ? 0 : performance.now()
  return (ms) => {
    const t = Math.max(0, (ms - start) / 1000)
    const run = smooth(t, 1.6, 2.2) * (1 - smooth(t, 9.8, 10.35))
    const distance = Math.min(8, Math.max(0, t - 2)) * 2.65
    const z = distance - 21.2
    const weave = run * Math.sin(distance * 0.64) * 0.98
    const close = smooth(t, 2, 10)
    const strike = smooth(t, 9.68, 10.52)
    const lift = smooth(t, 10.42, 11.28)
    const swallow = smooth(t, 11.03, 11.53)
    const retreat = smooth(t, 12.3, 16.5)
    const catchX = weave * (1 - strike)
    const stride = t * 8
    root.position.set(
      catchX - 0.61 * run * Math.cos(distance * 0.64) * (1 - close),
      0,
      z - 10 + 8.63 * close - 17 * retreat,
    )
    root.rotation.y = 0.27 * run * Math.cos(distance * 0.64) * (1 - close)
    for (const { leg, sign, i } of legs) {
      const step = stride + 2.1 * i + (sign * Math.PI) / 2
      leg.rotation.x = 0.48 * Math.sin(step)
      leg.position.y = 1.44 + 0.42 * Math.max(0, Math.cos(step))
      leg.position.z = -i * 0.83 + 0.47 * Math.sin(step)
    }
    head.position.set(
      0.13 * Math.sin(t * 3) * (1 - strike),
      2.72 +
        0.15 * Math.sin(stride * 2) * (1 - strike) -
        1.68 * strike +
        2.1 * lift,
      1.05 + 0.28 * strike,
    )
    head.rotation.z =
      0.08 * Math.sin(2 * t) + 0.21 * Math.sin(9 * t) * lift * (1 - swallow)
    jaw.rotation.x =
      0.13 + 0.99 * smooth(t, 8.45, 10.15) - 1.02 * smooth(t, 11.16, 11.57)
    actor.pose(t, t >= 1.82 && t < 10.56 ? 'run' : 'observe')
    actor.rig.visible = t < 11.52
    actor.rig.position.set(
      catchX,
      0.04 + 1.87 * lift + 0.64 * swallow,
      z + 0.67 - 0.22 * strike - 0.68 * swallow,
    )
    actor.rig.rotation.y =
      Math.PI * (smooth(t, 0.25, 1.21) - smooth(t, 1.5, 2.18)) +
      0.52 * run * Math.cos(distance * 0.64)
    actor.rig.rotation.z = lift * (1.43 + 0.18 * Math.sin(t * 14))
    actor.rig.position.x += lift * 0.76
    if (witness) {
      witness.pose(t + 0.35, 'observe')
      witness.rig.position.set(-2.35, 0, -2)
      witness.rig.rotation.y = 0.89
    }
    scar.visible = t >= 11.43
    const burst = t - 11.4
    embers.forEach((mesh, i) => {
      const radius = burst * (1 + (i % 8) * 0.36)
      mesh.visible = burst > 0 && burst < 2
      mesh.position.set(
        Math.cos(i * 2.4) * radius,
        Math.max(0.04, 3 + burst * (i % 6) - 7 * burst ** 2),
        0.6 + Math.sin(i * 2.4) * radius,
      )
    })
    flame.position.set(weave, 1.18, z + 1.54)
    flame.intensity =
      8 + 3 * Math.sin(t * 5) + 45 * Math.exp(-(((t - 11.44) * 8) ** 2))
    camera.aspect =
      renderer.domElement.clientWidth / renderer.domElement.clientHeight
    camera.updateProjectionMatrix()
    const wide = camera.aspect < 0.75 ? 1.18 : 1
    const shake = 0.085 * Math.exp(-(((t - 11.47) * 6) ** 2))
    const side = 1.38 * Math.sin(0.68 * t) * run
    camera.position.set(
      side + 0.45 * weave + shake * Math.sin(t * 53),
      1.28 + 0.28 * Math.cos(t) + 0.9 * lift + 3 * retreat,
      z + wide * (6.4 - 0.91 * run - 1.27 * lift + 1.35 * retreat),
    )
    camera.lookAt(
      0.48 * weave,
      1.65 + 1.02 * lift - 2.55 * retreat + shake * Math.cos(40 * t),
      z - 1.17 + 1.24 * close,
    )
    renderer.render(scene, camera)
  }
}
