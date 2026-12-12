import * as T from 'three'
import { inhabitant } from './rig.mjs'

// A local rehearsal. No requests, mutations, or autonomous events.
export function rehearsal(renderer, state) {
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
  for (let i = 0; i < 54; i++) {
    const x = Math.sin(i * 71) * 11,
      z = -3 - ((i * 37) % 17)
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
  const start = performance.now()
  const clamp = (t) => T.MathUtils.clamp(t, 0, 1)
  return (ms) => {
    const t = (ms - start) / 1000
    const approach = T.MathUtils.smoothstep(t, 0, 5),
      bite = T.MathUtils.smoothstep(t, 5, 5.75),
      rise = T.MathUtils.smoothstep(t, 6, 8)
    const retreat = T.MathUtils.smoothstep(t, 8, 11)
    root.position.z = -7 + 5.6 * approach - 10 * retreat
    head.position.set(
      0.08 * Math.sin(3 * t),
      2.85 + 0.09 * Math.sin(t * 4) - 1.55 * bite + 1.9 * rise,
      1.05 + 0.25 * bite,
    )
    jaw.rotation.x =
      0.12 +
      1.05 * T.MathUtils.smoothstep(t, 3, 5) -
      1.09 * T.MathUtils.smoothstep(t, 5.63, 5.95)
    actor.pose(t, 'observe')
    actor.rig.visible = t < 5.91
    actor.rig.position.set(
      0,
      0.04 + clamp((t - 5.5) * 2) * 0.5,
      0.47 - 0.54 * bite,
    )
    actor.rig.rotation.y = 3 * T.MathUtils.smoothstep(t, 1, 3)
    scar.visible = t > 5.83
    flame.intensity =
      8 + 3 * Math.sin(5 * t) + 28 * Math.exp(-(((t - 5.9) * 7) ** 2))
    camera.aspect =
      renderer.domElement.clientWidth / renderer.domElement.clientHeight
    camera.updateProjectionMatrix()
    camera.position.set(
      Math.sin(t * 0.58) * 1.45,
      1.36 + retreat * 2.9,
      6.4 - 1.95 * bite + 1.6 * rise,
    )
    camera.lookAt(0, 1.7 - retreat * 1.6, 0)
    renderer.render(scene, camera)
  }
}
