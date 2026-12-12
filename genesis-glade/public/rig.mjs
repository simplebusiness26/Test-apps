import * as T from 'three'
// A ring is [height, half width, half depth, fore/aft offset] in joint space.
export function inhabitant(look = {}, slot = 1) {
  const solar = slot === 2,
    rig = new T.Group()
  rig.name = 'Glade'
  rig.scale.setScalar(look.size || 1)
  const dark = '#111b28',
    trim = look.accent || (solar ? '#f25625' : '#098c90'),
    shell = look.fur || (solar ? '#eee4ca' : '#24374a'),
    edge = solar ? '#bb8853' : '#577082',
    cloth = look.coat || (solar ? '#752733' : '#af4728'),
    glow = look.eyes || (solar ? '#ffbd41' : '#54fff1')
  const mats = new Map(),
    sides = [-1, 1]
  let serial = 0
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    g.name = name
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  function mesh(parent, geometry, color, x = 0, y = 0, z = 0) {
    if (!mats.has(color))
      mats.set(
        color,
        color === glow
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({
              color,
              roughness: color === cloth ? 0.94 : 0.49,
              metalness: color === cloth ? 0 : 0.23,
              flatShading: true,
              side: T.DoubleSide,
            }),
      )
    const m = new T.Mesh(geometry, mats.get(color))
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    m.name = 'Panel' + serial++
    parent.add(m)
    return m
  }
  function loft(parent, color, rings, n = 8) {
    const v = [],
      ix = []
    rings.forEach(([y, w, d, z = 0], k) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * 2 * Math.PI) / n
        v.push(Math.sin(a) * w, y, z + Math.cos(a) * d)
        const j = k * n + i,
          q = k * n + ((i + 1) % n)
        if (k) ix.push(j - n, q - n, j, q - n, q, j)
      }
    })
    for (let i = 1; i < n - 1; i++) {
      const t = v.length / 3 - n
      ix.push(0, i + 1, i, t, t + i, t + i + 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setIndex(ix)
    g.computeVertexNormals()
    return mesh(parent, g, color)
  }
  const bar = (p, c, x, y, z, w, h, d, r = 0) => {
    const b = mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z)
    b.rotation.z = r
    return b
  }
  function disc(p, c, x, y, z, r, h) {
    const m = mesh(p, new T.CylinderGeometry(r, r, h, 12), c, x, y, z)
    m.rotation.x = Math.PI / 2
    return m
  }
  const hip = joint(rig, 'Hips', 0, 0.93),
    chest = joint(hip, 'Chest'),
    head = joint(chest, 'Head', 0, 0.785)
  loft(hip, dark, [
    [-0.105, 0.167, 0.107],
    [0.09, 0.184, 0.121],
    [0.28, 0.128, 0.107],
  ])
  loft(chest, shell, [
    [0.08, 0.143, 0.11],
    [0.31, 0.197, 0.143],
    [0.46, 0.296, 0.165],
    [0.58, 0.268, 0.122],
    [0.635, 0.1, 0.09],
  ])
  loft(chest, dark, [
    [0.56, 0.128, 0.101],
    [0.8, 0.106, 0.087],
  ])
  for (let i = 0; i < 3; i++)
    loft(chest, i === 0 ? edge : dark, [
      [0.08 + i * 0.062, 0.179, 0.132],
      [0.124 + i * 0.062, 0.167 + i * 0.015, 0.138],
    ])
  bar(chest, dark, 0, 0.455, 0.14, 0.105, 0.105, 0.03, 0.785)
  bar(chest, glow, 0, 0.455, 0.161, 0.065, 0.065, 0.025, 0.785)
  bar(hip, trim, -0.1, 0.094, 0.131, 0.077, 0.043, 0.021)
  const mantle = joint(chest, 'Mantle', 0, 0.596, -0.087)
  loft(mantle, cloth, [
    [-(solar ? 0.77 : 0.5), 0.35, 0.034, -0.2],
    [-0.22, 0.31, 0.056, -0.076],
    [0, 0.235, 0.048],
  ])
  const scarf = joint(chest, 'Stream', -0.219, 0.538, -0.098)
  if (look.wear !== 'none') {
    loft(
      chest,
      cloth,
      [
        [0.525, 0.257, 0.161],
        [0.589, 0.301, 0.174],
        [0.662, 0.192, 0.152],
      ],
      10,
    ).rotation.z = 0.105
    loft(
      scarf,
      look.wear === 'vest' ? trim : cloth,
      [
        [-(look.wear === 'cape' ? 1.13 : 0.81), 0.005, 0.01, -0.34],
        [-0.68, 0.089, 0.028, -0.28],
        [0, 0.07, 0.048],
      ],
      5,
    )
  }
  loft(
    head,
    shell,
    [
      [-0.146, 0.081, 0.091, 0.058],
      [-0.036, 0.19, 0.167],
      [0.15, 0.192, 0.17, -0.008],
      [0.231, 0.112, 0.108, -0.03],
      [0.253, 0.054, 0.042, -0.05],
    ],
    10,
  )
  head.scale.x = look.roundness || 1
  loft(
    head,
    dark,
    [
      [-0.082, 0.085, 0.061, 0.109],
      [0.02, 0.185, 0.078, 0.113],
      [0.126, 0.181, 0.07, 0.103],
      [0.155, 0.132, 0.043, 0.092],
    ],
    8,
  )
  loft(
    head,
    solar ? edge : shell,
    [
      [-(solar ? 0.216 : 0.132), 0.018, 0.024, solar ? 0.231 : 0.188],
      [-0.065, 0.081, 0.076, 0.175],
      [0.032, 0.053, 0.049, 0.168],
      [0.117, 0.023, 0.024, 0.169],
    ],
    6,
  )
  if (!solar) bar(head, dark, 0, -0.05, 0.249, 0.071, 0.039, 0.022)
  const limbs = []
  for (const sign of sides) {
    const id = sign < 0 ? 'L' : 'R'
    const eye = joint(head, 'Eye' + id, sign * 0.089, 0.052, 0.186)
    eye.rotation.set(0, sign * 0.38, sign * 0.21)
    bar(eye, glow, 0, 0, 0, 0.114, 0.026, 0.012)
    bar(eye, '#ffffff', sign * 0.009, 0, 0.008, 0.019, 0.029, 0.006)
    const brow = joint(head, 'Brow' + id, sign * 0.092, 0.097, 0.177)
    brow.rotation.y = sign * 0.36
    bar(brow, shell, 0, 0, 0, 0.167, 0.035, 0.035)
    const fin = joint(head, 'Fin' + id, sign * 0.123, 0.122, -0.016)
    fin.scale.y = look.ears || 1
    if (!solar) {
      loft(
        fin,
        shell,
        [
          [-0.03, 0.085, 0.084],
          [0.115, 0.072, 0.06, -0.028],
          [0.339, 0.003, 0.008, -0.085],
        ],
        5,
      )
      loft(
        fin,
        trim,
        [
          [0.006, 0.048, 0.02, 0.067],
          [0.219, 0.005, 0.008, -0.009],
        ],
        5,
      )
    } else
      for (let j = 0; j < 3; j++) {
        const blade = loft(
          fin,
          j === 1 ? trim : shell,
          [
            [0, 0.061, 0.054],
            [0.13, 0.074, 0.043, -0.08],
            [0.302 - j * 0.023, 0.003, 0.006, -0.16],
          ],
          5,
        )
        blade.rotation.z = -sign * (0.42 + j * 0.38)
      }
    const ear = disc(head, edge, sign * 0.179, 0.022, -0.023, 0.086, 0.048)
    ear.rotation.z = Math.PI / 2
    ear.rotation.x = 0
    bar(
      head,
      trim,
      sign * 0.146,
      -0.042,
      0.121,
      0.029,
      0.115,
      0.037,
      -sign * 0.48,
    )
    const arm = joint(chest, 'Shoulder' + id, sign * 0.296, 0.506)
    loft(arm, dark, [
      [-0.34, 0.06, 0.064],
      [-0.06, 0.086, 0.084],
      [0.022, 0.065, 0.065],
    ])
    loft(arm, sign < 0 ? trim : shell, [
      [-0.142, 0.108, 0.113],
      [0.015, 0.132, 0.131],
      [0.092, 0.066, 0.098],
    ])
    bar(arm, glow, 0, -0.069, 0.114, 0.104, 0.017, 0.014)
    const elbow = joint(arm, 'Elbow' + id, 0, -0.312)
    loft(elbow, shell, [
      [-0.313, 0.053, 0.065],
      [-0.125, 0.09, 0.098],
      [-0.041, 0.081, 0.09],
    ])
    bar(elbow, trim, 0, -0.23, 0.078, 0.07, 0.031, 0.014)
    const hand = joint(elbow, 'Hand' + id, 0, -0.303)
    bar(hand, dark, 0, -0.055, 0, 0.101, 0.11, 0.093)
    for (let j = 0; j < 3; j++)
      bar(
        hand,
        edge,
        0,
        -0.128,
        (j - 1) * 0.035,
        0.057,
        0.068,
        0.025,
        -sign * 0.21,
      )
    const thigh = joint(hip, 'Thigh' + id, sign * 0.11, -0.033)
    loft(thigh, dark, [
      [-0.419, 0.067, 0.072, 0.022],
      [-0.132, 0.108, 0.107],
      [0.014, 0.093, 0.088],
    ])
    bar(
      thigh,
      shell,
      sign * 0.066,
      -0.173,
      0.044,
      0.075,
      0.249,
      0.089,
      sign * 0.099,
    )
    const knee = joint(thigh, 'Knee' + id, 0, -0.393, 0.022)
    loft(knee, shell, [
      [-0.379, 0.068, 0.088, -0.035],
      [-0.195, 0.091, 0.11, -0.046],
      [-0.025, 0.088, 0.098],
      [0.048, 0.06, 0.07],
    ])
    bar(knee, trim, 0, -0.037, 0.087, 0.104, 0.068, 0.044)
    const foot = joint(knee, 'Ankle' + id, 0, -0.384, -0.033)
    loft(foot, dark, [
      [-0.118, 0.096, 0.17, 0.063],
      [-0.061, 0.099, 0.178, 0.056],
      [0.02, 0.083, 0.101],
    ])
    bar(foot, edge, 0, -0.093, 0.212, 0.115, 0.023, 0.021)
    limbs.push({ arm, elbow, hand, thigh, knee, foot, eye, brow, fin, sign })
  }
  if (look.hat && look.hat !== 'none') {
    const h = joint(head, 'Crest', 0, 0.238, 0)
    if (look.hat === 'beret')
      disc(h, cloth, 0, 0, 0, 0.199, 0.072).rotation.x = 0
    else {
      const n = { star: 5, flower: 7, sprout: 2 }[look.hat]
      for (let j = 0; j < n; j++) {
        const a = (j - (n - 1) * 0.5) * 0.37
        bar(
          h,
          trim,
          Math.sin(a) * 0.09,
          Math.cos(a) * 0.09,
          0,
          0.044,
          0.178,
          0.031,
          -a,
        )
      }
    }
  }
  const perch = joint(rig, 'Seat', 0, 0.38, 0)
  disc(perch, dark, 0, 0, 0, 0.229, 0.092).rotation.x = 0
  disc(perch, trim, 0, -0.054, 0, 0.202, 0.023).rotation.x = 0
  disc(perch, edge, 0, -0.2, 0, 0.052, 0.284).rotation.x = 0
  disc(perch, dark, 0, -0.35, 0, 0.194, 0.051).rotation.x = 0
  function pose(t, action = 'observe') {
    const run = action === 'run',
      walk = run || action === 'walk',
      nap = action === 'sleep',
      sit = nap || action === 'sit',
      work = [
        'art',
        'music',
        'code',
        'develop',
        'write',
        'diary',
        'message',
        'plan',
        'research',
      ].includes(action)
    const phase = t * (run ? 12 : 7.07),
      breath = Math.sin(t * 2.04)
    perch.scale.setScalar(sit ? 1 : 0.00001)
    hip.position.y =
      (sit ? 0.545 : 0.93) +
      0.009 * breath +
      (walk ? 0.055 * Math.abs(Math.sin(phase)) : 0)
    hip.rotation.z = nap
      ? 0.32
      : walk
        ? 0.038 * Math.cos(phase)
        : 0.018 * breath
    chest.rotation.x = nap ? 0.56 : run ? 0.28 : work ? 0.136 : 0.027 * breath
    chest.rotation.y = walk
      ? 0.143 * Math.sin(phase)
      : 0.07 * Math.sin(t * 1.24)
    head.rotation.set(
      nap ? 0.58 : work ? 0.214 : 0.057 * Math.cos(t * 1.73),
      walk ? -0.09 * Math.sin(phase) : 0.26 * Math.sin(t * 0.89),
      0.062 * Math.sin(t * 1.3),
    )
    mantle.rotation.x = 0.1 + Number(walk) * 0.46 + 0.083 * breath
    scarf.rotation.x = mantle.rotation.x + 0.122 * Math.cos(t * 4)
    scarf.rotation.z = -0.27 + 0.138 * breath
    for (const {
      sign: s,
      arm,
      elbow,
      hand,
      thigh,
      knee,
      foot,
      eye,
      brow,
      fin,
    } of limbs) {
      const stride = s * Math.sin(phase),
        swing = s * Math.cos(phase)
      eye.scale.set(
        look.eyeSize || 1,
        (look.eyeSize || 1) *
          (nap
            ? 0.06
            : Math.max(0.06, Math.min(1, Math.abs(Math.sin(t * 0.87)) * 14))),
        1,
      )
      brow.rotation.z = s * (0.22 + 0.09 * Math.sin(t * 1.4 + s))
      fin.rotation.z =
        -s * ((solar ? 0.041 : 0.28) + 0.073 * Math.sin(t * 2 + s))
      thigh.rotation.x = sit
        ? -1.56
        : walk
          ? stride * (run ? 0.93 : 0.59) - 0.16
          : -0.082
      thigh.rotation.z = s * (sit ? 0.28 : 0.086)
      knee.rotation.x = sit
        ? 1.49
        : walk
          ? 0.22 + Math.max(0, swing) * (run ? 1.25 : 0.61)
          : 0.16
      foot.rotation.x = sit
        ? 0.044
        : -(thigh.rotation.x + knee.rotation.x) * 0.72
      arm.rotation.z = s * (0.129 + 0.047 * breath)
      arm.rotation.x = work
        ? -0.65 + 0.119 * Math.sin(t * 6 + s)
        : sit
          ? -0.59
          : walk
            ? -stride * (run ? 0.85 : 0.52)
            : 0.11 + 0.055 * breath
      elbow.rotation.x = work
        ? -1.12 + 0.26 * Math.cos(t * 6 + s)
        : run
          ? -1.38
          : sit
            ? -0.96
            : -0.34 - 0.09 * breath
      hand.rotation.x = work ? 0.35 + 0.19 * Math.sin(t * 7) : 0.103
    }
  }
  pose(0)
  return { rig, pose }
}
