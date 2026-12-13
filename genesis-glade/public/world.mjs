import * as T from 'three'
import { places, labels, equipment } from '../src/places.mjs'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const pi = Math.PI,
  tau = pi * 2
const assets = {
  box: new T.BoxGeometry(),
  round: new RoundedBoxGeometry(1, 1, 1, 1, 0.12),
  ball: new T.SphereGeometry(1, 12, 8),
  bud: new T.SphereGeometry(1, 6, 4),
  pine: new T.ConeGeometry(1, 1, 8),
  pole: new T.CylinderGeometry(1, 1, 1, 12),
  pot: new T.CylinderGeometry(1, 0.76, 1, 10),
  pebble: new T.DodecahedronGeometry(1, 0),
  ring: new T.TorusGeometry(1, 0.09, 5, 22),
  glow: new T.SphereGeometry(1, 8, 6),
}
export function poseModel(model, tracks, time) {
  for (const [part, axis, period, degrees] of tracks || []) {
    const phase = (time % period) / period,
      angle = Math.abs(degrees) === 360 ? phase : Math.sin(phase * Math.PI * 2)
    model.children[0].children[part].rotation[axis] =
      (angle * degrees * Math.PI) / 180
  }
}
export function sculpture(parts) {
  const group = new T.Group()
  for (const [kind, color, x, y, z, a, b, c] of parts) {
    const geo = {
      box: assets.box,
      sphere: assets.ball,
      cone: assets.pine,
      cylinder: assets.pole,
    }[kind]
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color }))
    m.position.set(x, y, z)
    m.scale.set(
      kind === 'box' ? a : a / 2,
      kind === 'sphere' ? b / 2 : b,
      kind === 'box' ? c : c / 2,
    )
    group.add(m)
  }
  const bounds = new T.Box3().setFromObject(group),
    center = bounds.getCenter(new T.Vector3()),
    dim = bounds.getSize(new T.Vector3()).length()
  group.position.copy(center).multiplyScalar(-1)
  const result = new T.Group()
  result.add(group)
  result.scale.setScalar(2.7 / dim)
  return result
}
export function makeWorld(scene) {
  scene.background = new T.Color('#071327')
  scene.fog = new T.FogExp2('#122439', 0.026)
  const interactive = [],
    banks = [],
    sun = new T.DirectionalLight(0xc6e7ff, 2.45)
  sun.position.set(4, 9, 5)
  scene.add(sun, new T.HemisphereLight(0xc5e3ff, 0x7385c5, 1.85))
  const rim = new T.DirectionalLight(0x389bff, 3)
  rim.position.set(-3, 4, -5)
  scene.add(rim)
  function build(parent, run) {
    const bins = [[], []]
    run((x, y, z, a, b, c, color, lit = 0) =>
      bins[lit].push([x, y, z, a, b, c, color]),
    )
    const dummy = new T.Object3D()
    bins.forEach((arr, i) => {
      const mesh = new T.InstancedMesh(
        assets.box,
        i
          ? new T.MeshBasicMaterial()
          : new T.MeshStandardMaterial({ roughness: 0.58, metalness: 0.24 }),
        arr.length,
      )
      arr.forEach(([x, y, z, a, b, c, color], j) => {
        dummy.position.set(x, y, z)
        dummy.scale.set(a, b, c)
        dummy.updateMatrix()
        mesh.setMatrixAt(j, dummy.matrix)
        mesh.setColorAt(j, new T.Color(color))
      })
      parent.add(mesh)
    })
  }
  const blue = '#339dff',
    ice = '#96e8ff',
    iron = '#43526c',
    steel = '#70839d',
    black = '#101728'
  build(scene, (box) => {
    box(0, -0.14, 0, 33, 0.2, 27, black)
    for (let x = -15; x <= 15; x += 1.5)
      for (let z = -12; z <= 12; z += 1.5)
        box(
          x,
          -0.048,
          z,
          1.478,
          0.09,
          1.478,
          ((x + z) / 1.5) % 2 ? '#314056' : '#2b374c',
        )
    for (const z of [-6.6, -2, 2.1, 6.5]) {
      box(0, 0.002, z, 25, 0.008, 0.12, black)
      box(0, 0.01, z, 25, 0.005, 0.028, blue, 1)
      for (let x = -12; x <= 12; x += 0.6)
        box(x, 0.01, z + 0.1, 0.16, 0.006, 0.042, steel)
    }
    for (let i = -7; i <= 7; i++) {
      for (const edge of [-1, 1]) {
        const x = i * 1.9,
          z = edge * 10
        box(x, 3, z, 1.86, 6, 0.4, black)
        box(x, 2.65, z - edge * 0.22, 1.62, 4.9, 0.19, iron)
        for (let j = 0; j < 13; j++) {
          box(x, 0.56 + j * 0.34, z - edge * 0.33, 1.53, 0.29, 0.12, black)
          box(
            x - 0.53,
            0.58 + j * 0.34,
            z - edge * 0.407,
            0.24,
            0.04,
            0.03,
            (i + j) % 4 ? blue : ice,
            1,
          )
        }
        box(x + 0.86, 3, z - edge * 0.45, 0.042, 6, 0.04, blue, 1)
      }
    }
    for (const x of [-13, 13]) {
      box(x, 3, 0, 0.55, 6, 22, black)
      for (let z = -9; z < 10; z += 2) {
        box(x * 0.975, 3, z, 0.26, 6, 0.3, iron)
        box(x * 0.963, 3, z, 0.03, 5, 0.12, ice, 1)
      }
    }
    for (const z of [-9, -6, 0, 6, 9]) {
      box(0, 6.5, z, 26, 0.35, 0.48, iron)
      box(0, 6.3, z, 24, 0.08, 0.14, ice, 1)
    }
  })
  function monitor(parent, title, id) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 216
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#07162e'
    ctx.fillRect(0, 0, 768, 216)
    ctx.fillStyle = '#328aff'
    ctx.fillRect(0, 0, 12, 216)
    ctx.font = 'bold 28px monospace'
    ctx.fillStyle = '#73ceff'
    ctx.fillText('MM   /   TERMINAL    ' + id, 43, 57)
    ctx.font = 'bold 57px sans-serif'
    ctx.fillStyle = '#e3f5ff'
    ctx.fillText(title, 40, 139, 675)
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = i % 10 ? '#285689' : '#66ecff'
      ctx.fillRect(42 + i * 12, 183, 6, 7)
    }
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const obj = new T.Mesh(
      new T.PlaneGeometry(2.47, 0.705),
      new T.MeshBasicMaterial({ map }),
    )
    obj.position.set(0, 1.64, -1.19)
    parent.add(obj)
    return obj
  }
  Object.entries(places).forEach(([site, [x, z]], i) => {
    const g = new T.Group()
    g.position.set(x, 0, z)
    scene.add(g)
    banks.push(g)
    build(g, (box) => {
      for (const sign of [-1, 1]) {
        box(sign * 1.05, 0.44, -1, 0.38, 0.88, 0.72, iron)
        box(sign * 1.05, 0.47, -0.632, 0.25, 0.63, 0.04, black)
        box(sign * 1.05, 0.54, -0.61, 0.05, 0.41, 0.01, blue, 1)
        box(sign * 1.29, 1.51, -1.28, 0.075, 1.16, 0.16, steel)
        box(sign * 1.03, 0.008, 0, 0.58, 0.01, 0.03, blue, 1)
      }
      box(0, 0.88, -1, 2.85, 0.12, 0.99, steel)
      box(0, 0.818, -0.5, 2.7, 0.026, 0.02, blue, 1)
      box(0, 1.64, -1.31, 2.63, 0.85, 0.22, black)
      box(0, 1.13, -1.3, 0.39, 0.4, 0.12, iron)
      box(0, 0.96, -0.83, 0.94, 0.04, 0.3, black)
      for (let j = 0; j < 4; j++)
        box(0, 0.987, -0.92 + 0.06 * j, 0.83, 0.008, 0.026, '#7fc7ed', 1)
    })
    const obj = monitor(g, labels[site], String(i + 1).padStart(2, '0'))
    obj.userData = { site, label: labels[site], what: equipment[site] }
    interactive.push(obj)
  })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const map = new T.CanvasTexture(canvas),
    painting = new T.Mesh(
      new T.PlaneGeometry(1.08, 1.08),
      new T.MeshBasicMaterial({ map }),
    )
  painting.position.set(1.4, 2.75, -5.32)
  painting.visible = false
  scene.add(painting)
  return {
    canvas,
    map,
    painting,
    interactive,
    sync() {},
    tick() {
      scene.fog.density = 0.029
    },
    corridor(camera, target, follow) {
      for (const g of banks) {
        const d = camera.position.clone().sub(target),
          offset = g.position
            .clone()
            .add(new T.Vector3(0, 1, -1))
            .sub(target),
          k = offset.dot(d) / d.lengthSq()
        g.visible =
          !follow ||
          k < 0.05 ||
          k > 1.1 ||
          offset.addScaledVector(d, -k).length() > 1.48
      }
    },
  }
}
