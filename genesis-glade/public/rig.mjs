import * as T from 'three'
const unit = new T.SphereGeometry(1, 28, 18)
const blob = new T.SphereGeometry(1, 44, 32)
const pos = blob.attributes.position
for (let i = 0; i < pos.count; i++) {
  const y = pos.getY(i),
    f = 1 - 0.108 * y - 0.02 * y * y
  pos.setXYZ(i, pos.getX(i) * f, y, pos.getZ(i) * (1 - 0.065 * y))
}
blob.computeVertexNormals()
const materials = new Map()
function mat(c) {
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.76 }))
  return materials.get(c)
}
function add(parent, node, name, x, y, z) {
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  return node
}
function ball(parent, name, c, x, y, z, a, b, d, geo = unit) {
  const o = add(
    parent,
    new T.Mesh(geo, typeof c === 'object' ? c : mat(c)),
    name,
    x,
    y,
    z,
  )
  o.scale.set(a, b, d)
  o.castShadow = true
  o.receiveShadow = false
  return o
}
function joint(parent, name, x, y, z) {
  return add(parent, new T.Group(), name, x, y, z)
}
function stroke(p, n, c, points, r = 0.014) {
  const a = new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x)))
  const o = new T.Mesh(new T.TubeGeometry(a, 12, r, 7, false), mat(c))
  o.name = n
  p.add(o)
  return o
}
const tau = Math.PI * 2
export function inhabitant(style = {}) {
  const {
    fur = '#fff1d2',
    accent = '#f69a73',
    coat = '#087d71',
    eyes = '#462832',
    hat = 'sprout',
    wear = 'scarf',
    size = 1,
    ears = 1,
    roundness = 1,
    eyeSize = 1,
  } = style
  const rig = new T.Group()
  rig.name = 'Glade'
  const hips = joint(rig, 'Hips', 0, 0.35, 0)
  const belly = joint(hips, 'Chest', 0, 0.24, 0)
  const head = joint(belly, 'Head', 0, 0.69, 0.014)
  const tuft = joint(head, 'Crown', 0, 0.56, 0)
  const limbs = [],
    lids = [],
    glints = []
  const cream = '#fff7df',
    ink = '#47242c',
    pink = '#ff9685',
    leaf = '#65b855',
    gold = '#ffb62e'
  const gloss = new T.MeshStandardMaterial({
    color: eyes,
    roughness: 0.17,
    metalness: 0.04,
  })
  const light = new T.MeshBasicMaterial({ color: '#fffdf2' })
  ball(belly, 'Pear', fur, 0, -0.01, 0, 0.435, 0.53, 0.37, blob)
  ball(belly, 'Bib', cream, 0, -0.06, 0.255, 0.327, 0.345, 0.135)
  ball(head, 'Cloud', fur, 0, 0.028, 0, 0.762, 0.65, 0.625, blob)
  const tail = joint(hips, 'Tail', 0, 0.03, -0.29)
  for (let i = -1; i <= 1; i++)
    ball(
      tail,
      'Plume' + (i + 1),
      i === 0 ? fur : accent,
      i * 0.105,
      0.15,
      -0.17,
      0.16,
      0.3,
      0.15,
    ).rotation.z = -i * 0.55
  for (const side of [-1, 1]) {
    const tag = side === -1 ? 'L' : 'R'
    const ear = joint(head, 'Fin' + tag, 0.57 * side, 0.31, -0.04)
    ball(ear, 'Lobe' + tag, fur, 0, 0.235, 0, 0.187, 0.35, 0.142, blob)
    ball(ear, 'Velvet' + tag, accent, 0, 0.252, 0.08, 0.123, 0.255, 0.076)
    ball(
      ear,
      'Pip' + tag,
      cream,
      -0.03 * side,
      0.367,
      0.15,
      0.042,
      0.073,
      0.013,
    ).rotation.z = -0.14 * side
    const foot = joint(hips, 'Ankle' + tag, 0.208 * side, -0.13, 0)
    ball(foot, 'Boot' + tag, accent, 0, -0.096, 0.051, 0.18, 0.126, 0.23)
    ball(foot, 'Sock' + tag, fur, 0, -0.04, 0.026, 0.172, 0.138, 0.194)
    const arm = joint(belly, 'Shoulder' + tag, 0.342 * side, 0.123, -0.005)
    ball(arm, 'Paw' + tag, fur, 0, -0.165, 0.012, 0.128, 0.229, 0.145, blob)
    ball(arm, 'Pad' + tag, accent, 0, -0.305, 0.077, 0.085, 0.07, 0.059)
    limbs.push({ arm, foot, side, ear })
    const eye = joint(head, 'Eye' + tag, 0.285 * side, 0.006, 0.575)
    eye.rotation.y = 0.32 * side
    ball(eye, 'Glass' + tag, gloss, 0, 0, 0, 0.113, 0.147, 0.069)
    ball(
      eye,
      'Iris' + tag,
      '#945135',
      0.001,
      -0.052,
      0.039,
      0.083,
      0.076,
      0.022,
    )
    ball(eye, 'Pupil' + tag, '#291c26', 0, 0.016, 0.032, 0.092, 0.111, 0.041)
    ball(eye, 'Catch' + tag, light, -0.035, 0.061, 0.071, 0.033, 0.038, 0.012)
    ball(eye, 'Glimmer' + tag, light, 0.046, -0.048, 0.07, 0.014, 0.015, 0.007)
    const closed = joint(head, 'Lash' + tag, 0.285 * side, 0.005, 0.604)
    closed.rotation.y = 0.32 * side
    stroke(
      closed,
      'Lid' + tag,
      ink,
      [
        [-0.094, 0, 0],
        [0, -0.037, 0.02],
        [0.094, 0.004, 0],
      ],
      0.017,
    )
    glints.push({ eye, closed })
    const cheek = joint(head, 'Cheek' + tag, 0.437 * side, -0.13, 0.499)
    cheek.rotation.y = 0.53 * side
    cheek.rotation.x = 0.22
    ball(cheek, 'Peach' + tag, pink, 0, 0, 0, 0.128, 0.064, 0.025)
    for (let i = -1; i < 2; i++)
      ball(
        cheek,
        'Freckle' + tag + (i + 1),
        '#ffd4a7',
        i * 0.045,
        0.005,
        0.024,
        0.009,
        0.021,
        0.007,
      ).rotation.z = -0.43
    const brow = joint(head, 'Brow' + tag, 0.26 * side, 0.226, 0.551)
    brow.rotation.y = 0.33 * side
    ball(
      brow,
      'Arch' + tag,
      '#b27650',
      0,
      0,
      0,
      0.063,
      0.016,
      0.017,
    ).rotation.z = -0.17 * side
    lids.push({ brow, side })
  }
  // A tiny double curl at the muzzle and a soft heart-shaped nose.
  for (const side of [-1, 1]) {
    stroke(
      head,
      'Smile' + (side + 1),
      ink,
      [
        [0, -0.11, 0.635],
        [0.032 * side, -0.142, 0.626],
        [0.063 * side, -0.14, 0.62],
        [0.089 * side, -0.116, 0.613],
      ],
      0.011,
    )
  }
  const mouth = ball(head, 'Yawn', ink, 0, -0.155, 0.614, 0.041, 0.047, 0.016)
  ball(head, 'Nose', ink, 0, -0.079, 0.627, 0.045, 0.032, 0.029)
  ball(head, 'NoseLight', '#c28c7a', -0.012, -0.068, 0.652, 0.013, 0.008, 0.004)
  for (let i = -1; i <= 1; i++)
    ball(
      head,
      'Fringe' + (i + 1),
      fur,
      i * 0.12,
      0.552,
      0.19,
      0.122,
      0.177,
      0.106,
    ).rotation.z = -i * 0.48 - 0.18
  if (wear !== 'none') {
    if (wear === 'vest' || wear === 'cape')
      ball(
        belly,
        'Jacket',
        coat,
        0,
        0,
        wear === 'cape' ? -0.16 : 0,
        0.466,
        0.407,
        0.39,
      )
    const ring = ball(belly, 'Kerchief', coat, 0, 0.222, 0, 0.485, 0.145, 0.421)
    ring.rotation.z = -0.1
    ball(belly, 'Knot', coat, 0.311, 0.15, 0.303, 0.107, 0.106, 0.1)
    ball(
      belly,
      'Ribbon',
      coat,
      0.382,
      0.02,
      0.293,
      0.09,
      0.191,
      0.054,
    ).rotation.z = 0.48
    ball(belly, 'Button', gold, 0.29, 0.162, 0.392, 0.061, 0.061, 0.03)
    ball(belly, 'Inlay', '#fff3b1', 0.286, 0.172, 0.42, 0.024, 0.024, 0.014)
  }
  if (hat === 'beret') {
    ball(tuft, 'Beret', coat, 0, 0.061, 0, 0.55, 0.2, 0.45).rotation.z = -0.17
    ball(tuft, 'ButtonTop', gold, -0.1, 0.26, 0, 0.069, 0.055, 0.064)
  } else if (hat !== 'none') {
    stroke(
      tuft,
      'Shoot',
      '#347c42',
      [
        [0, 0.02, 0],
        [0.01, 0.19, 0],
        [-0.04, 0.31, 0],
      ],
      0.025,
    )
    for (const i of [-1, 1]) {
      const wing = ball(
        tuft,
        'Leaf' + (i + 1),
        i === 1 ? leaf : '#94cd54',
        i * 0.118,
        0.302 + i * 0.018,
        0,
        0.094,
        i === 1 ? 0.218 : 0.17,
        0.064,
        blob,
      )
      wing.rotation.z = -i * 1.01
    }
    if (hat === 'flower' || hat === 'star') {
      for (let i = 0; i < 5; i++) {
        const angle = (i * tau) / 5
        ball(
          tuft,
          'Petal' + i,
          hat === 'flower' ? cream : gold,
          Math.sin(angle) * 0.098,
          0.31 + Math.cos(angle) * 0.098,
          0.054,
          0.06,
          0.104,
          0.044,
        ).rotation.z = -angle
      }
      ball(tuft, 'Pollen', gold, 0, 0.31, 0.107, 0.08, 0.08, 0.036)
    }
  }
  rig.scale.setScalar(size)
  function pose(t, mode = 'observe') {
    const sleeping = mode === 'sleep',
      moving = ['walk', 'run'].includes(mode),
      running = mode === 'run',
      seated =
        sleeping ||
        ['sit', 'diary', 'reflection', 'write', 'research', 'recall'].includes(
          mode,
        )
    const crafting = [
      'art',
      'model',
      'music',
      'write',
      'diary',
      'reflection',
      'invention',
      'code',
      'place',
      'move_object',
    ].includes(mode)
    const phase = t * tau * (running ? 1.85 : 1.125),
      wave = Math.sin(phase),
      breathe = Math.sin(t * (sleeping ? 1.55 : 2.6))
    const hop = moving
      ? Math.sin(phase) ** 2 * (running ? 0.118 : 0.061)
      : 0.012 * breathe
    hips.position.y = 0.35 + hop - (seated ? 0.131 : 0)
    hips.rotation.set(
      sleeping ? 0.13 : running ? 0.17 : 0,
      moving ? 0.08 * wave : 0,
      moving ? 0.055 * wave : Math.sin(t * 1.52) * 0.021,
    )
    belly.scale.set(roundness, 1 + 0.016 * breathe, Math.sqrt(roundness))
    belly.position.y = 0.24 + (sleeping ? -0.04 : 0)
    head.rotation.set(
      (sleeping ? 0.39 : crafting ? 0.21 : -0.04) + Math.sin(t * 3.1) * 0.026,
      Math.sin(t * 0.83) * 0.16 + (crafting ? -0.18 : 0),
      sleeping ? -0.29 : 0.06 * Math.sin(t * 1.2) - 0.04,
    )
    head.scale.set(1 / Math.sqrt(roundness), 1, 1 / Math.sqrt(roundness))
    tuft.rotation.z = 0.127 * Math.sin(t * 3.1) + (moving ? 0.155 * wave : 0)
    tail.rotation.x = 0.58 + 0.22 * Math.sin(t * 3.6)
    tail.rotation.y = 0.34 * Math.cos(t * 2.5)
    for (const { arm, foot, side, ear } of limbs) {
      const stride = wave * side
      foot.rotation.x = seated
        ? -1.14
        : moving
          ? stride * (running ? 1.03 : 0.78)
          : -0.03
      foot.position.set(
        0.208 * side,
        -0.13 + (moving ? 0.055 * Math.max(0, stride) : seated ? 0.033 : 0),
        seated ? 0.25 : moving ? stride * 0.112 : 0,
      )
      arm.rotation.set(
        crafting
          ? -1.21 + 0.23 * Math.sin(6 * t + side * 1.3)
          : seated
            ? -0.82
            : moving
              ? -0.14 - stride * 0.87
              : -0.25 + 0.07 * Math.cos(t * 2),
        0,
        side *
          (crafting
            ? 0.03
            : seated
              ? -0.19
              : 0.23 + 0.084 * Math.sin(t * 2.17)),
      )
      ear.scale.set(1, ears, 1)
      ear.rotation.z =
        -side *
        ((sleeping ? 1.94 : 0.86) +
          0.09 * Math.sin(3 * t + side) +
          (moving
            ? 0.13 * Math.sin(phase + 0.37)
            : 0.066 * Math.pow(Math.max(0, Math.sin(5 * t)), 12)))
      ear.rotation.x = 0.07 * Math.sin(t * 2 + side)
    }
    const blink = sleeping
      ? 0
      : Math.min(
          1,
          Math.abs(((t + 0.45) % 4.73) - 2.1) * 9,
          Math.abs(((t + 0.69) % 8.81) - 5.3) * 11,
        )
    for (const { eye, closed } of glints) {
      eye.scale.set(eyeSize, Math.max(0.0001, blink) * eyeSize, eyeSize)
      closed.scale.setScalar(blink < 0.24 ? eyeSize : 0.0001)
    }
    for (const { brow, side } of lids)
      brow.position.y = 0.226 + 0.02 * Math.sin(t * 2.8 + side)
    mouth.scale.y = sleeping
      ? 0.018 + 0.012 * breathe
      : 0.001 + 0.021 * Math.max(0, Math.sin(t * 1.43)) ** 12
    return rig
  }
  pose(0)
  return { rig, pose }
}
