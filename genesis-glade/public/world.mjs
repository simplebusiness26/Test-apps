import * as T from 'three'
import { meadowPlants, sunflowers, weather } from '../src/places.mjs'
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
const palette = [
  '#fbca48',
  '#f88254',
  '#fff8d5',
  '#f9a8ac',
  '#e37fa9',
  '#f2f3f0',
]
const wood = '#985234',
  oak = '#c77642',
  maple = '#f2bd78',
  dark = '#55332a',
  mint = '#419886',
  teal = '#096565',
  leaf = '#3b934f',
  rose = '#d55b42',
  paper = '#ffefc2',
  lamp = '#ffe593',
  blue = '#6599ba'
const material = new T.MeshLambertMaterial(),
  lit = new T.MeshBasicMaterial()
const transform = new T.Object3D()
function seed(n) {
  return () =>
    ((n = (Math.imul(1664525, n) + 1013904223) | 0) >>> 0) / 4294967296
}
function shade() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d'),
    a = g.createRadialGradient(32, 32, 1, 32, 32, 32)
  a.addColorStop(0, 'rgba(40,49,26,.48)')
  a.addColorStop(0.5, 'rgba(48,56,32,.27)')
  a.addColorStop(1, 'rgba(40,50,21,0)')
  g.fillStyle = a
  g.fillRect(0, 0, 64, 64)
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
  })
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
  const random = seed(217),
    pick = (a) => a[Math.floor(random() * a.length)]
  const world = new T.Group()
  scene.add(world)
  const batches = {},
    animated = [],
    interactive = []
  const shadowMat = shade()
  // Mask intervening scenery in the camera corridor without changing stored positions.
  const eye = { value: new T.Vector3() },
    aim = { value: new T.Vector3() },
    cut = { value: 1 }
  for (const m of [material, lit])
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { gladeEye: eye, gladeAim: aim, cut })
      shader.vertexShader =
        'uniform vec3 gladeEye, gladeAim;uniform float cut;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
    #include <project_vertex>
    #ifdef USE_INSTANCING
     vec3 mid=instanceMatrix[3].xyz;
     vec3 ray=gladeEye-gladeAim;
     vec3 line=normalize(ray);
     float along=dot(mid-gladeAim,line);
     vec3 gap=mid-(gladeAim+along*line);
     if(cut>.5 && mid.y>.24 && along>.28 && along<length(ray)+1.8 && length(gap)<1.24+min(1.66,length(instanceMatrix[0].xyz))){gl_Position=vec4(3.,3.,3.,1.);}
    #endif
   `,
        )
    }
  function corridor(camera, target, enabled) {
    eye.value.copy(camera.position)
    aim.value.copy(target)
    cut.value = enabled ? 1 : 0
  }

  const ground = new T.PlaneGeometry()
  ground.rotateX(-pi / 2)
  assets.shadow = ground
  function part(kind, c, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0) {
    transform.position.set(x, y, z)
    transform.rotation.set(rx, ry, rz)
    transform.scale.set(a, b, d)
    transform.updateMatrix()
    ;(batches[kind] ??= []).push([transform.matrix.clone(), new T.Color(c)])
  }
  const box = (...p) => part('box', ...p),
    soft = (...p) => part('round', ...p),
    ball = (...p) => part('ball', ...p),
    bud = (...p) => part('bud', ...p),
    cone = (...p) => part('pine', ...p),
    pole = (...p) => part('pole', ...p)
  const shadow = (x, z, a, b, y = 0.019) =>
    part('shadow', '#ffffff', x, y, z, a, 1, b)
  function flush(target = world) {
    for (const [kind, draw] of Object.entries(batches)) {
      if (!draw.length) continue
      const m = new T.InstancedMesh(
        assets[kind],
        kind === 'shadow' ? shadowMat : kind === 'glow' ? lit : material,
        draw.length,
      )
      draw.forEach(([matrix, c], i) => {
        m.setMatrixAt(i, matrix)
        if (kind !== 'shadow') m.setColorAt(i, c)
      })
      m.castShadow = !['glow', 'shadow', 'bud'].includes(kind)
      m.receiveShadow = kind !== 'shadow'
      target.add(m)
      draw.length = 0
    }
  }
  function toy(site, label, what, x, y, z, w, h, d) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshBasicMaterial({ visible: false }),
    )
    m.position.set(x, y, z)
    m.userData = { site, label, what }
    world.add(m)
    interactive.push(m)
  }
  function flower(x, z, s, col, y = 0) {
    const height = 0.34 * s
    pole('#42804a', x, y + height / 2, z, 0.013 * s, height, 0.013 * s)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257
      bud(
        col,
        x + 0.069 * s * Math.sin(a),
        y + height + 0.065 * s * Math.cos(a),
        z,
        0.053 * s,
        0.073 * s,
        0.037 * s,
        0.09,
        0,
        -a,
      )
    }
    bud(
      '#ffb425',
      x,
      y + height,
      z + 0.046 * s,
      0.047 * s,
      0.048 * s,
      0.034 * s,
    )
    bud(
      '#78b43e',
      x + 0.045 * s,
      y + height * 0.43,
      z,
      0.09 * s,
      0.032 * s,
      0.043 * s,
      0,
      0,
      0.6,
    )
  }
  function pot(x, y, z, s, c = rose) {
    part('pot', c, x, y + 0.205 * s, z, 0.24 * s, 0.41 * s, 0.24 * s)
    pole(c, x, y + 0.392 * s, z, 0.27 * s, 0.085 * s, 0.27 * s)
    pole(dark, x, y + 0.439 * s, z, 0.22 * s, 0.01, 0.22 * s)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.89
      bud(
        i % 2 ? leaf : '#7bb347',
        x + 0.18 * s * Math.cos(a),
        y + 0.62 * s,
        z + 0.18 * s * Math.sin(a),
        0.085 * s,
        (0.23 + random() * 0.19) * s,
        0.085 * s,
        0.92 * Math.sin(a),
        0,
        -0.9 * Math.cos(a),
      )
    }
  }
  function tree(x, z, s, pine = false) {
    const color = pick([
      '#358452',
      '#488849',
      '#619d45',
      '#5e9846',
      '#8bad49',
      '#3d9860',
      '#54955a',
    ])
    shadow(x, z, 3.6 * s, 2.45 * s)
    pole(wood, x, 0.96 * s, z, 0.156 * s, 2 * s, 0.156 * s)
    if (pine)
      for (let i = 0; i < 3; i++)
        cone(
          ['#1a6651', '#287953', '#469251'][i],
          x,
          (1.38 + i * 0.62) * s,
          z,
          (1.02 - 0.147 * i) * s,
          1.81 * s,
          (1.02 - 0.147 * i) * s,
        )
    else {
      ball(color, x, 2.52 * s, z, 1.17 * s, 1.32 * s, 1.09 * s)
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257
        ball(
          i % 2 ? color : '#78ab48',
          x + 0.68 * s * Math.sin(a),
          s * (2 + random() * 0.45),
          z + 0.69 * s * Math.cos(a),
          0.704 * s,
          0.826 * s,
          0.74 * s,
        )
        if (i % 2 === 0)
          bud(
            '#f89b45',
            x + 1.22 * s * Math.sin(a),
            s * (1.95 + random() * 0.42),
            z + 1.22 * s * Math.cos(a),
            0.115 * s,
            0.123 * s,
            0.115 * s,
          )
      }
    }
  }
  function lampPost(x, z, s = 1) {
    pole(wood, x, 0.73 * s, z, 0.046 * s, 1.46 * s, 0.046 * s)
    pole(teal, x, 1.47 * s, z, 0.19 * s, 0.081 * s, 0.19 * s)
    part('glow', lamp, x, 1.67 * s, z, 0.151 * s, 0.209 * s, 0.151 * s)
    cone(teal, x, 1.92 * s, z, 0.28 * s, 0.25 * s, 0.28 * s)
    bud('#ffc358', x, 2.056 * s, z, 0.053 * s, 0.066 * s, 0.053 * s)
  }
  function books(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const h = 0.245 + random() * 0.28,
        c = pick([rose, maple, mint, blue, paper, '#426379'])
      box(c, x + i * 0.148, y + h / 2, z, 0.129, h, 0.21)
      box('#ffe59a', x + i * 0.148, y + h * 0.66, z + 0.109, 0.108, 0.03, 0.014)
    }
  }
  function table(x, z, w, y = 0.66) {
    soft(oak, x, y, z, w, 0.13, 0.74)
    for (let i of [-1, 1])
      for (let j of [-1, 1])
        box(wood, x + i * (w / 2 - 0.12), y * 0.5, z + j * 0.25, 0.12, y, 0.12)
  }
  function bench(x, z) {
    for (let i = -1; i <= 1; i++)
      soft(maple, x, 0.45, z + i * 0.155, 1.78, 0.113, 0.145)
    for (let i of [-1, 1]) {
      box(wood, x + i * 0.65, 0.25, z, 0.12, 0.48, 0.45)
      box(wood, x + i * 0.65, 0.66, z - 0.22, 0.1, 0.87, 0.1)
    }
    soft(oak, x, 0.92, z - 0.174, 1.78, 0.29, 0.117)
  }
  function windowAt(x, z, w = 1.45) {
    soft(wood, x, 1.76, z, w + 0.23, 1.68, 0.122)
    box('#a1dcd8', x, 1.76, z + 0.08, w, 1.45, 0.079)
    box(paper, x, 1.76, z + 0.16, w + 0.04, 0.069, 0.08)
    box(paper, x, 1.76, z + 0.16, 0.072, 1.5, 0.08)
    box(oak, x, 0.98, z + 0.12, w + 0.33, 0.109, 0.26)
    for (let i of [-1, 1])
      soft(rose, x + i * w * 0.53, 1.78, z + 0.156, 0.245, 1.69, 0.172)
  }
  function hut(x, z, w, c) {
    shadow(x, z, w * 1.35, 4)
    soft('#ffe2aa', x, 1.23, z, w, 2.46, 2.3)
    for (let i of [-1, 1]) {
      box(c, x + i * w * 0.251, 2.89, z, w * 0.62, 0.225, 2.84, 0, 0, -i * 0.52)
      box(wood, x + i * w * 0.433, 1.2, z + 1.14, 0.12, 2.42, 0.095)
    }
    box(wood, x, 2.46, z + 1.18, w, 0.145, 0.1)
    soft(teal, x - 0.51, 0.794, z + 1.16, 0.88, 1.68, 0.17)
    windowAt(x + 0.51, z + 1.16, 0.63)
    pot(x - 0.97, 0.03, z + 1.44, 0.72)
  }
  // Soft banks and mossy stones. The large plane receives the directional shadows.
  pole('#9ac95c', 0, -0.226, 0, 42, 0.45, 42)
  for (let i = 0; i < 38; i++) {
    const a = (i * tau) / 38,
      r = 26 + random() * 9
    ball(
      pick(['#72a977', '#629d78', '#86b88a']),
      Math.sin(a) * r,
      -2,
      Math.cos(a) * r,
      6 + random() * 5,
      5 + random() * 7,
      6,
    )
  }
  for (let i = 0; i < 83; i++) {
    const a = i * 2.39996,
      r = 13.7 + random() * 10
    tree(Math.sin(a) * r, Math.cos(a) * r, 0.66 + random() * 0.93, i % 3 !== 0)
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996
    // Preserve a clear landing around the forest and both approach paths.
    let x = -6.82 + Math.sin(a) * (1.9 + random() * 3.45)
    let z = 5.7 + Math.cos(a) * (1.4 + random() * 2.52)
    const size = 0.55 + 0.53 * random()
    const u = Math.max(
      0,
      Math.min(1, (-4.4 * x + 4.1 * z) / (4.4 ** 2 + 4.1 ** 2)),
    )
    if (
      Math.hypot(x + 4.4 * u, z - 4.1 * u) < 2.2 ||
      (x > -6.4 && z < 5.7) ||
      (x > -9.3 && x < -6.5 && z < 3.5)
    ) {
      x = -8.8 + Math.sin(a) * 2.4
      z = 6.3 + Math.cos(a) * 1.8
    }
    tree(x, z, size, i % 2 === 0)
  }
  for (const [x, z, s] of [
    [-3, -1, 1.05],
    [4.6, -1, 1.06],
    [-10, -1, 1.16],
    [10.8, -1, 1.28],
    [1.65, 7.1, 0.73],
    [9, 5, 1.12],
    [11, 2, 0.9],
    [-11, 6, 1.17],
  ])
    tree(x, z, s)
  let dp = 0
  const path = (x, z, a, b, c) =>
    pole(c, x, 0.003 + 0.00006 * dp++, z, a, 0.018, b)
  path(0, 0, 2.54, 1.88, '#d1d975')
  for (let i = -22; i <= 22; i++) {
    const x = i * 0.46
    path(
      x,
      -2.72 + Math.cos(x) * 0.18,
      0.49,
      0.55,
      i % 3 ? '#eac17f' : '#f1ca83',
    )
  }
  for (let i = 0; i < 20; i++)
    path(
      -0.3 + Math.sin(i * 0.53) * 0.155,
      -2.78 + i * 0.36,
      0.64,
      0.54,
      '#ecc782',
    )
  path(0, 0, 1.35, 1.16, '#edcf8d')
  for (let i = 0; i < 34; i++) {
    const theta = random() * tau,
      r = 1.16 + random() * 0.65
    bud(
      '#ffe5a9',
      Math.cos(theta) * r,
      0.021,
      Math.sin(theta) * r * 0.79,
      0.04 + random() * 0.06,
      0.016,
      0.043,
    )
  }
  for (let i = 0; i < 730; i++) {
    let x = random() * 24 - 12,
      z = random() * 14 - 3
    if (
      Math.abs(z + 2.7) < 0.52 ||
      Math.abs(x) < 0.61 ||
      x * x + z * z < 2 ||
      ((x - 5) / 3.4) ** 2 + ((z - 5.76) / 2.64) ** 2 < 1
    )
      continue
    let s = 0.07 + random() * 0.18
    for (let j = -1; j <= 1; j++)
      part(
        'pine',
        pick(['#80b13d', '#a8d447', '#74ad4b', '#c1da52']),
        x + j * 0.04,
        0.43 * s,
        z,
        0.036,
        s,
        0.034,
        0,
        0,
        -j * 0.46,
      )
    if (i % 5 === 0) flower(x, z, 0.46 + random() * 0.66, pick(palette))
  }
  for (let i = 0; i < 130; i++) {
    const a = 2.39996 * i,
      r = 1.64 + random() * 1.69,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r * 0.754
    if (Math.abs(x) < 0.69 || (z > 1.1 && Math.abs(x) < 1.32)) continue
    if (i % 3 === 1)
      bud(
        pick(['#609c39', '#78ad48', '#87b940']),
        x,
        0.134,
        z,
        0.258,
        0.207,
        0.26,
      )
    else flower(x, z, 0.52 + random() * 0.76, pick(palette))
  }
  for (const [x, z] of sunflowers) {
    flower(x, z, 1.42 + random() * 0.85, '#ffc531')
  }
  // Five connected open-front rooms with a timber roof and hanging bulbs.
  const rooms = [
    [-7.4, 3.95, '#f6cdc3', '#bf6652'],
    [-3.47, 3.9, '#ffe7af', '#cb5940'],
    [1.13, 5.15, '#ffdda0', '#df7041'],
    [5.38, 3.4, '#b8d8c7', '#337979'],
    [8.84, 3.46, '#f1c790', '#337979'],
  ]
  for (const [x, w, c, r] of rooms) {
    const z = -6.55
    soft(c, x, 1.73, z, w, 3.46, 0.22)
    for (let i = 0; i < 9; i++)
      box(
        i % 2 ? '#e3a464' : '#ebaf72',
        x,
        0.013,
        -6.3 + i * 0.345,
        w - 0.012,
        0.058,
        0.334,
      )
    box(wood, x - w / 2, 1.67, z + 0.18, 0.174, 3.34, 0.216)
    box(wood, x, 3.32, z + 0.222, w, 0.21, 0.24)
    for (let i of [-1, 1])
      box(r, x, 3.69, z + i * 0.79, w + 0.035, 0.21, 2.03, i * 0.451)
    for (let i = 0; i < 8; i++)
      box(
        r,
        x - w * 0.5 + (i * w) / 8 + 0.21,
        3.74,
        z + 0.8,
        0.082,
        0.218,
        2.05,
        0.451,
      )
    soft('#874739', x, 3.243, z + 1.69, w + 0.064, 0.135, 0.167)
    for (let i = -1; i <= 1; i++) {
      const X = x + i * w * 0.314
      pole(dark, X, 3.1, z + 1.63, 0.012, 0.27, 0.012)
      part('glow', lamp, X, 2.95, z + 1.63, 0.082, 0.122, 0.082)
    }
  }
  for (let x of [-7.65, -3.46, 5.4]) windowAt(x, -6.396, 1.72)
  for (let i = 0; i < 4; i++)
    box(wood, -8.42 + i * 0.65, 0.36, -6.01, 0.115, 0.761, 0.127)
  soft(wood, -7.49, 0.29, -5.34, 2.67, 0.34, 1.43)
  soft(paper, -7.49, 0.53, -5.31, 2.65, 0.33, 1.4)
  soft(mint, -7.87, 0.707, -5.3, 1.89, 0.194, 1.39)
  for (let i = 0; i < 4; i++)
    box('#83cdc1', -8.55 + i * 0.334, 0.808, -5.31, 0.063, 0.015, 1.32)
  soft('#fff4d5', -6.58, 0.74, -5.36, 0.682, 0.193, 1.02)
  lampPost(-5.84, -5.6, 0.759)
  toy(
    'bedroom',
    'Quilt & pillows',
    'The bedroom is always available for a nap.',
    -7.42,
    0.62,
    -5.31,
    2.7,
    1.06,
    1.4,
  )
  soft('#d3663f', -3.43, 0.399, -5.6, 2.81, 0.62, 1.053)
  soft('#eca15a', -3.43, 0.909, -5.98, 2.71, 0.86, 0.326)
  for (const i of [-1, 1]) {
    soft('#ffbe69', -3.43 + i * 1.2, 0.666, -5.57, 0.365, 0.721, 1.04)
    soft(
      i === 1 ? teal : paper,
      -3.43 + i * 0.682,
      0.923,
      -5.66,
      0.59,
      0.55,
      0.25,
      -0.17,
      0.09,
      i * 0.17,
    )
  }
  pole('#e18b5e', -3.52, 0.049, -4.16, 1.68, 0.03, 0.688)
  pole('#ffdb93', -3.52, 0.07, -4.16, 1.43, 0.018, 0.55)
  pot(-1.4, 0.04, -5.2, 1.28, teal)
  toy(
    'home',
    'Reading sofa',
    'A sunlit place to sit and reflect.',
    -3.43,
    0.6,
    -5.6,
    2.8,
    1.26,
    1.06,
  )
  // Easel faces the viewing aisle.
  for (const i of [-1, 1])
    box(wood, 0.32 + i * 0.48, 1.044, -5.328, 0.096, 2.12, 0.1, 0, 0, i * 0.257)
  box(oak, 0.32, 1.32, -5.33, 0.134, 2.58, 0.11)
  windowAt(2.14, -6.396, 1.64)
  soft(wood, 0.32, 1.55, -5.235, 1.68, 1.5, 0.127)
  box('#fffae0', 0.32, 1.55, -5.155, 1.526, 1.365, 0.05)
  box(maple, 0.32, 0.83, -5.09, 1.93, 0.113, 0.214)
  table(2.624, -5.64, 1.88)
  for (let i = 0; i < 5; i++)
    pole(palette[i], 2.09 + i * 0.242, 0.866, -5.53, 0.086, 0.281, 0.086)
  pot(3.24, 0.75, -5.66, 0.641)
  toy(
    'studio',
    'Studio easel',
    'The latest shared painting appears here.',
    0.32,
    1.55,
    -5.2,
    1.69,
    1.65,
    0.21,
  )
  table(5.42, -5.46, 2.74)
  box(dark, 5.38, 1, -5.69, 0.159, 0.65, 0.14)
  soft('#193943', 5.38, 1.49, -5.65, 1.666, 1.013, 0.136)
  box('#234856', 5.38, 1.477, -5.574, 1.539, 0.898, 0.032)
  for (let i = 0; i < 7; i++) {
    const width = 0.221 + random() * 0.663
    box(
      i % 2 ? '#7acbc5' : '#ffc673',
      4.805 + width * 0.5,
      1.804 - 0.091 * i,
      -5.546,
      width,
      0.028,
      0.012,
    )
  }
  soft(dark, 5.386, 0.761, -5.267, 1.16, 0.098, 0.313)
  pot(6.52, 0.73, -5.41, 0.54)
  toy(
    'lab',
    'Workbench',
    'Programs run inside a limited maths language with built-in tests.',
    5.4,
    1.321,
    -5.56,
    2.46,
    1.63,
    0.701,
  )
  for (let i = 0; i < 4; i++) {
    const y = 0.14 + 0.717 * i
    box(wood, 8.8, y, -6.057, 3.35, 0.08, 0.45)
    books(7.31, y + 0.061, -6.052, 20)
  }
  table(8.244, -5.154, 1.74)
  box(paper, 8.18, 0.755, -5.109, 0.669, 0.05, 0.453)
  toy(
    'library',
    'Reference shelves',
    'Searches and article extracts come from public encyclopaedia pages.',
    8.83,
    1.4,
    -6,
    3.4,
    3,
    0.45,
  )
  // Music pavilion
  pole(oak, -8, 0.012, 1.021, 2.061, 0.12, 1.67)
  for (let s of [-1, 1])
    pole(wood, -8 + s * 1.725, 1.414, 0.4, 0.074, 2.83, 0.074)
  cone(teal, -8, 3.044, 0.75, 2.27, 1.431, 2.27)
  ball(goldColor(), -8, 3.83, 0.75, 0.147, 0.18, 0.147)
  function goldColor() {
    return '#ffb039'
  }
  table(-8, 0.27, 2.48)
  soft(dark, -8, 1.19, 0.11, 2.294, 0.961, 0.344)
  for (let i = 0; i < 22; i++) {
    box(paper, -9.057 + i * 0.1, 0.781, 0.481, 0.091, 0.072, 0.284)
    if (![2, 6].includes(i % 7))
      box(dark, -9.012 + i * 0.1, 0.871, 0.446, 0.051, 0.072, 0.159)
  }
  toy(
    'music',
    'Piano',
    'Listen to shared compositions in the gallery.',
    -8,
    1.07,
    0.225,
    2.481,
    1.82,
    0.656,
  )
  // Pond with a sandy rim, reeds, a tiny pier and surface glints.
  pole('#e6c579', 5.25, 0.017, 5.87, 3.799, 0.034, 2.693)
  pole('#53bfb4', 5.25, 0.043, 5.87, 3.559, 0.058, 2.445)
  pole('#319ba0', 5.56, 0.075, 5.97, 2.721, 0.017, 1.943)
  for (let i = 0; i < 23; i++) {
    const a = i * 2.39996,
      r = random() * 0.93,
      x = 5.25 + Math.sin(a) * r * 3.38,
      z = 5.87 + Math.cos(a) * r * 2.27
    if (i % 3 === 0) {
      pole('#8bb941', x, 0.097, z, 0.226, 0.034, 0.184)
      if (i % 2 === 0) bud('#ffaaaa', x, 0.17, z, 0.089, 0.122, 0.092)
    } else {
      const m = new T.Mesh(
        assets.ball,
        new T.MeshBasicMaterial({ color: '#baf4df' }),
      )
      m.scale.set(0.16, 0.008, 0.021)
      m.position.set(x, 0.096, z)
      world.add(m)
      animated.push((t) => {
        m.position.x = x + 0.169 * Math.sin(t * 0.621 + i)
        m.scale.x = 0.13 + 0.091 * Math.cos(t + i)
      })
    }
  }
  for (let i = 0; i < 39; i++) {
    const a = i * 2.39996,
      x = 5.25 + 3.65 * Math.sin(a),
      z = 5.87 + 2.54 * Math.cos(a)
    if (z < 4.51 && x < 5.6) continue
    part(
      'pebble',
      pick(['#92a48d', '#87a789', '#bbbc99']),
      x,
      0.123,
      z,
      0.29,
      0.23,
      0.31,
    )
    if (i % 2)
      for (let j = 0; j < 3; j++)
        cone(leaf, x + j * 0.11, 0.298, z, 0.067, 0.79, 0.087, 0.16)
  }
  for (let i = 0; i < 9; i++)
    soft(i % 2 ? oak : maple, 4, 0.151, 3.28 + i * 0.212, 1.592, 0.128, 0.191)
  for (let x of [3.23, 4.77]) pole(wood, x, 0.175, 4.864, 0.093, 0.645, 0.093)
  for (const [x, z, s, c] of meadowPlants) flower(x, z, s, c)
  bench(7.5, 1.718)
  lampPost(6.176, 1.454)
  toy(
    'meadow',
    'Meadow bench',
    'A quiet corner overlooking the lake.',
    7.48,
    0.461,
    1.67,
    1.94,
    1.047,
    0.71,
  )
  toy(
    'lake',
    'Lily lake',
    'A shallow inlet with a timber jetty.',
    5.38,
    0.061,
    6.004,
    5.5,
    0.211,
    3.84,
  )
  for (const [x, z] of [
    [-2.15, 1.92],
    [2.62, -1.6],
    [-6.49, -1.68],
    [9.765, -1.34],
  ])
    lampPost(x, z, 0.884)
  for (let i = 0; i < 10; i++)
    pot(
      -2.496 + i * 0.27,
      0.02,
      -2.026,
      0.424 + (i % 3) * 0.065,
      i % 2 ? teal : rose,
    )
  flush()
  // Instanced geometry keeps the garden at a small constant number of draw calls.
  const moving = [],
    additions = new T.Group()
  world.add(additions)
  function sync(state) {
    for (const o of additions.children) if (o.isInstancedMesh) o.dispose()
    additions.clear()
    moving.length = 0
    for (let n = 0; n < state.land; n++)
      for (let s of [-1, 1])
        box(
          '#87b45d',
          n % 2 ? 5.1 : -5.1,
          0.01,
          s * (11 + 4 * Math.floor(n / 2)),
          10.266,
          0.046,
          4.81,
        )
    for (const o of state.objects) {
      const [x, z] = o.at
      if (o.kind === 'tree') tree(x, z, 0.88)
      if (o.kind === 'flower')
        for (let i = 0; i < 7; i++)
          flower(
            x + Math.sin(i) * 0.38,
            z + Math.cos(i) * 0.38,
            1.69,
            pick(palette),
          )
      if (o.kind === 'bench') bench(x, z)
      if (o.kind === 'lantern') lampPost(x, z)
      if (o.kind === 'pond') pole('#4ab6b1', x, 0.047, z, 1.34, 0.045, 0.834)
      if (['cottage', 'greenhouse', 'windmill'].includes(o.kind)) {
        hut(x, z, 2.7, o.kind === 'greenhouse' ? mint : rose)
        if (o.kind === 'windmill')
          for (let i = 0; i < 4; i++) {
            const a = (i * pi) / 2 + 0.65
            box(
              paper,
              x + 0.64 * Math.sin(a),
              2.42 + 0.64 * Math.cos(a),
              z + 1.58,
              0.22,
              1.3,
              0.111,
              0,
              0,
              -a,
            )
          }
      }
      if (o.kind === 'model') {
        const m = sculpture(o.parts)
        m.position.set(x, 1.18, z - 0.5)
        additions.add(m)
        if (o.motion) moving.push([m, o.motion])
        pole(wood, x, 0.203, z - 0.5, 0.74, 0.42, 0.74)
      }
    }
    flush(additions)
  }
  const sun = new T.DirectionalLight('#ffe5b6', 2.08)
  sun.position.set(-7, 11, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 13,
    top: 13,
    bottom: -13,
    near: 0.1,
    far: 39,
  })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.00038
  sun.shadow.normalBias = 0.02
  const hemi = new T.HemisphereLight('#fff2e5', '#ffcc9d', 1.68)
  scene.add(hemi, sun)
  const key = new T.DirectionalLight('#fff6e2', 0.711)
  key.position.set(6, 6, 6)
  scene.add(key)
  const sky = new T.Color('#afe3e0')
  scene.background = sky
  scene.fog = new T.FogExp2(sky, 0.045)
  const motes = new T.BufferGeometry(),
    list = []
  for (let i = 0; i < 400; i++)
    list.push(random() * 25 - 12.5, random() * 5 + 0.23, random() * 19 - 9)
  motes.setAttribute('position', new T.Float32BufferAttribute(list, 3))
  const pollen = new T.Points(
    motes,
    new T.PointsMaterial({
      color: '#fff4a8',
      size: 0.045,
      opacity: 0.8,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(pollen)
  const rain = new T.Points(
    motes,
    new T.PointsMaterial({
      color: '#dfffff',
      size: 0.055,
      opacity: 0.7,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(rain)
  const shadeRig = new T.Mesh(ground, shadowMat)
  shadeRig.scale.set(1.57, 1, 1.234)
  scene.add(shadeRig)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const painting = new T.Mesh(
    new T.PlaneGeometry(1.314, 1.314),
    new T.MeshBasicMaterial({ map }),
  )
  painting.position.set(0.32, 1.55, -5.12)
  painting.visible = false
  world.add(painting)
  function tick(t, at, x, y, z) {
    for (let f of animated) f(t)
    for (const [m, motion] of moving) poseModel(m, motion, t)
    shadeRig.position.set(x, y + 0.017, z)
    const h = (at / 3600000) % 24,
      day = T.MathUtils.smoothstep(Math.sin(((h - 6) * pi) / 12), -0.3, 0.66),
      condition = weather(at),
      storm = condition === 'Rain'
    sky.set('#254067').lerp(new T.Color(storm ? '#bbd4d4' : '#bce7e5'), day)
    scene.fog.color.copy(sky)
    scene.fog.density = condition === 'Mist' ? 0.086 : 0.041
    sun.intensity = 0.44 + day * (storm ? 0.76 : 1.75)
    sun.color.set('#ffbd82').lerp(new T.Color('#ffe8c8'), day)
    hemi.color.set('#a7bcf8').lerp(new T.Color('#fffaef'), day)
    hemi.intensity = 1.082 + day * 0.89
    key.intensity = 0.88 - 0.27 * day
    pollen.rotation.y = Math.sin(t * 0.134) * 0.034
    pollen.position.y = Math.sin(t * 0.54) * 0.159
    rain.visible = storm
    rain.position.y = -((t * 2.4) % 1)
  }
  return {
    corridor,
    tick,
    sync,
    interactive,
    painting,
    canvas,
    map,
    shadowMat,
    sun,
  }
}
