import { rehearsal } from './maw.mjs'
import * as T from 'three'
import { makeWorld, sculpture, poseModel } from './world.mjs'
import { inhabitant } from './rig.mjs'
import { position, places } from '../src/places.mjs'
export function paint(canvas, art) {
  const g = canvas.getContext('2d'),
    s = canvas.width / 100
  g.save()
  g.scale(s, s)
  g.fillStyle = art.background
  g.fillRect(0, 0, 100, 100)
  for (const o of art.shapes) {
    g.strokeStyle = g.fillStyle = o.color
    g.beginPath()
    if (o.type === 'circle') {
      g.arc(o.x, o.y, o.r, 0, Math.PI * 2)
      g.fill()
    }
    if (o.type === 'rect') g.fillRect(o.x, o.y, o.w, o.h)
    if (o.type === 'line') {
      g.lineWidth = o.width
      g.lineCap = 'round'
      g.moveTo(o.x, o.y)
      g.lineTo(o.x2, o.y2)
      g.stroke()
    }
  }
  g.restore()
}
export function galleryModel(canvas, parts, motion) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }),
    s = new T.Scene(),
    cam = new T.PerspectiveCamera(41, 1, 0.1, 18)
  const light = new T.DirectionalLight('#fff3df', 2.45)
  light.position.set(-3, 6, 5)
  const m = sculpture(parts)
  s.add(m, light, new T.HemisphereLight('#fffade', '#ffe9eb', 1.91))
  cam.position.set(0, 1.41, 3.62)
  cam.lookAt(0, 0, 0)
  r.setSize(480, 480, false)
  s.background = new T.Color('#d7e5d1')
  let angle = 0.5
  function draw() {
    m.rotation.y = angle
    r.render(s, cam)
  }
  canvas.onpointermove = (e) => {
    if (e.buttons) {
      angle += e.movementX * 0.017
      draw()
    }
  }
  draw()
  let frame
  if (motion?.length) {
    const animate = (t) => {
      if (!canvas.isConnected) return
      poseModel(m, motion, t / 1000)
      draw()
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
  }
  return () => {
    cancelAnimationFrame(frame)
    r.dispose()
    r.forceContextLoss()
  }
}
export function viewer(canvas, inspect) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(41, 1, 0.07, 83),
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const world = makeWorld(scene)
  // Re-use the scenery pass on slow GPUs when the camera is still. The articulated
  // character, daylight and floating pollen retain their own live render pass.
  const cache = new T.WebGLRenderTarget(1, 1),
    lastCam = new T.Matrix4(),
    pixels = new T.Vector2()
  let lowPower = false,
    refreshAt = 0
  scene.traverse((obj) => {
    if (obj.isLight) obj.layers.enable(1)
    if (obj.isPoints) obj.layers.set(1)
  })
  camera.layers.enable(1)
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  let state,
    companion,
    otherSig,
    pet,
    signature = '',
    land = '',
    offset = 0,
    mode = 'Follow',
    focus = '',
    yaw = 0.12,
    pitch = 0.247,
    radius = 4.66,
    now = 0,
    base = 0,
    w = 0,
    h = 0,
    ratio = 1,
    shot = false
  let prev = 0,
    frames = 0,
    lastShadow = 0,
    statsAt = 0
  const desired = new T.Vector3(),
    target = new T.Vector3(),
    camPos = new T.Vector3()
  const touches = new Map()
  let distance = 0,
    drag = 0
  const pinch = () => {
    const [a, b] = [...touches.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    canvas.setPointerCapture(e.pointerId)
    if (touches.size === 2) distance = pinch()
    drag = 0
  }
  canvas.onpointermove = (e) => {
    const o = touches.get(e.pointerId)
    if (!o) return
    const dx = e.clientX - o.x,
      dy = e.clientY - o.y
    o.x = e.clientX
    o.y = e.clientY
    drag += Math.abs(dx) + Math.abs(dy)
    if (touches.size === 2) {
      const d = pinch()
      radius = T.MathUtils.clamp((radius * distance) / Math.max(1, d), 2.35, 39)
      distance = d
    } else {
      yaw -= dx * 0.007
      pitch = T.MathUtils.clamp(pitch + dy * 0.005, 0.035, 1.5)
    }
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    radius = T.MathUtils.clamp(radius * Math.exp(e.deltaY * 0.001), 2.35, 39)
  }
  canvas.onpointerup = (e) => {
    touches.delete(e.pointerId)
    if (drag > 6 || touches.size) return
    const r = canvas.getBoundingClientRect()
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    )
    ray.setFromCamera(pointer, camera)
    const obj = ray.intersectObjects(world.interactive)[0]?.object
    if (obj) inspect(obj.userData)
  }
  canvas.onpointercancel = (e) => touches.delete(e.pointerId)
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    const mobile = w < 761
    ratio = shot
      ? 1
      : Math.min(
          devicePixelRatio,
          mobile ? 1.6 : 1.4,
          Math.sqrt(1670000 / (w * h)),
        )
    renderer.setPixelRatio(ratio)
    renderer.setSize(shot ? 720 : w, shot ? 1280 : h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }
  const marks = new Map()
  function change(s) {
    for (const life of [s, s.other].filter(Boolean)) {
      for (const scar of life.scars || []) {
        if (marks.has(scar.id)) continue
        const pos = position(life, scar.site) || places.garden
        const mark = new T.Group()
        mark.position.set(pos[0], 0.31, pos[1] + 0.84)
        for (const i of [-1, 0, 1]) {
          const cut = new T.Mesh(
            new T.BoxGeometry(0.065, 0.03, 1.14),
            new T.MeshBasicMaterial({ color: 0xff5226 }),
          )
          cut.position.x = i * 0.26
          cut.rotation.y = 0.35
          mark.add(cut)
        }
        marks.set(scar.id, mark)
        scene.add(mark)
      }
    }
    const additions = (s.other?.objects || []).map((o) => ({ ...o, at: o.at }))
    state = {
      ...s,
      objects: [...s.objects, ...additions],
      land: Math.max(s.land, s.other?.land || 0),
    }
    s = state
    const next = JSON.stringify([s.other?.slot, s.other?.look])
    if (s.other && next !== otherSig) {
      if (companion) scene.remove(companion.rig)
      companion = inhabitant(s.other.look, s.other.slot)
      companion.rig.traverse((o) => o.layers.set(1))
      scene.add(companion.rig)
      otherSig = next
    }
    offset = s.serverTime - Date.now()
    const sig = JSON.stringify(s.look)
    if (sig !== signature) {
      signature = sig
      if (pet) scene.remove(pet.rig)
      pet = inhabitant(s.look, s.slot)
      pet.rig.traverse((obj) => obj.layers.set(1))
      scene.add(pet.rig)
      refreshAt = 0
      renderer.shadowMap.needsUpdate = true
    }
    if (land !== JSON.stringify([s.objects, s.land])) {
      land = JSON.stringify([s.objects, s.land])
      world.sync(s)
      renderer.shadowMap.needsUpdate = true
      refreshAt = 0
    }
    if (s.activity?.painting) art(s.activity.painting)
  }
  function art(data) {
    paint(world.canvas, data)
    world.map.needsUpdate = true
    world.painting.visible = true
    refreshAt = 0
  }
  function set(m, site = '') {
    mode = m
    focus = site
    base = performance.now() / 1000
    ;[yaw, pitch, radius] = {
      Follow: [0.12, 0.239, 4.92],
      Portrait: [0.072, 0.134, 3.64],
      Cinema: [0.09, 0.209, 5.21],
      Overhead: [0.09, 1.08, 12],
      World: [0, 1.12, 27],
      Visit: [0.12, 0.414, 6.84],
    }[m]
  }
  let liveAttack, playingId, play
  const preview = new URLSearchParams(location.search).get('preview') === 'maw'
  function render(ms) {
    requestAnimationFrame(render)
    if (!state || document.hidden || ms - prev < (reduced ? 55 : 30)) return
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) resize()
    const stamp = Date.now() + offset
    const hunt = [state.hunt, state.other?.hunt].find(
      (x) => x && stamp >= x.start && stamp < x.end,
    )
    if (!preview && hunt) {
      if (playingId !== hunt.id) {
        playingId = hunt.id
        liveAttack = rehearsal(
          renderer,
          { ...hunt, other: hunt.id === state.id ? state.other : state },
          true,
        )
        document.body.classList.add('rehearsal')
      }
      prev = ms
      liveAttack(stamp - hunt.start)
      return
    }
    if (playingId) {
      document.body.classList.remove('rehearsal')
      playingId = null
      liveAttack = null
      refreshAt = 0
    }
    if (preview) {
      if (!play) {
        play = rehearsal(renderer, state)
        document.body.classList.add('rehearsal')
        const exit = document.createElement('a')
        exit.href = '/'
        exit.id = 'exitRehearsal'
        exit.textContent = 'Preview · ' + state.name + ' · Return to live Glade'
        document.body.append(exit)
      }
      prev = ms
      play(ms)
      return
    }
    const delta = ms - prev
    prev = ms
    now = Date.now() + offset
    const t = ms * 0.001,
      act = state.activity || {
        kind: 'observe',
        site: state.site,
        from: state.site,
        start: state.born,
        travel: 0,
      }
    const [x0, z0] = position(state, act.from) || places.garden,
      [x1, z1] = position(state, act.site) || places.garden
    const progress = act.travel
        ? T.MathUtils.clamp((now - act.start) / act.travel, 0, 1)
        : 1,
      walking = progress < 1
    let x = x0 + (x1 - x0) * progress,
      z = z0 + (z1 - z0) * progress
    let y =
      z < -3.55
        ? 0.043
        : z > 3.18 && Math.abs(x - 4) < 0.91
          ? 0.219
          : z > 3.4 && ((x - 5.26) / 3.7) ** 2 + ((z - 5.89) / 2.52) ** 2 < 1
            ? 0.096
            : x < -6.5 && z < 2.73
              ? 0.076
              : 0.021
    const action = walking
      ? act.kind === 'run'
        ? 'run'
        : 'walk'
      : ['run', 'walk'].includes(act.kind)
        ? 'observe'
        : act.kind
    if (companion && state.other) {
      const b = state.other,
        a = b.activity || { from: b.site, site: b.site }
      const src = position(state, a.from) || places.garden,
        dst = position(state, a.site) || places.garden
      const k = a.travel
        ? T.MathUtils.clamp((now - a.start) / a.travel, 0, 1)
        : 1
      let ox = src[0] + (dst[0] - src[0]) * k,
        oz = src[1] + (dst[1] - src[1]) * k
      if (Math.hypot(x - ox, z - oz) < 1.07) {
        x += state.slot === 2 ? 0.57 : -0.57
        ox += b.slot === 2 ? 0.57 : -0.57
      }
      companion.pose(
        t + 1.4,
        k < 1
          ? a.kind === 'run'
            ? 'run'
            : 'walk'
          : ['walk', 'run'].includes(a.kind)
            ? 'observe'
            : a.kind,
      )
      companion.rig.position.set(ox, 0.04, oz)
      companion.rig.rotation.y =
        k < 1 ? Math.atan2(dst[0] - src[0], dst[1] - src[1]) : -0.26
    }
    pet.pose(t, action)
    pet.rig.position.set(x, y, z)
    const angle = walking
      ? Math.atan2(x1 - x0, z1 - z0)
      : 0.055 * Math.sin(0.91 * t) + Math.min(0.42, Math.max(-0.42, yaw * 0.4))
    pet.rig.rotation.y +=
      Math.atan2(
        Math.sin(angle - pet.rig.rotation.y),
        Math.cos(angle - pet.rig.rotation.y),
      ) * 0.14
    const center =
      mode === 'World' ? [0, 0] : focus ? position(state, focus) : [x, z]
    const mobile = camera.aspect < 0.84,
      full = mode === 'World' || mode === 'Overhead'
    const scale = state.look.size || 1
    desired.set(
      center[0],
      focus ? 0.978 : full ? 0.45 : (1.09 + (mobile ? -0.054 : 0)) * scale + y,
      center[1],
    )
    const az =
      yaw + (mode === 'Cinema' ? 0.732 * Math.sin((t - base) * 0.237) : 0)
    const rad =
      radius *
      (mode === 'World' && mobile
        ? 1.77
        : mobile && mode === 'Visit'
          ? 1.212
          : full || focus
            ? 1
            : scale * (mobile ? Math.max(1.32, 0.72 / camera.aspect) : 1))
    const dist = Math.cos(pitch) * rad
    camPos
      .set(Math.sin(az) * dist, Math.sin(pitch) * rad, dist * Math.cos(az))
      .add(desired)
    let speed = frames === 0 || reduced ? 1 : 1 - Math.exp(-delta * 0.008)
    target.lerp(desired, speed)
    camera.position.lerp(camPos, speed)
    camera.lookAt(target)
    world.tick(t, now, x, y, z)
    scene.fog.density *= Math.min(1, 7.7 / rad)
    world.corridor(camera, target, !full)
    if (ms - lastShadow > (walking ? 142 : 960)) {
      renderer.shadowMap.needsUpdate = true
      lastShadow = ms
    }
    camera.updateMatrixWorld()
    const fixed = lastCam.elements.every(
      (n, i) => Math.abs(n - camera.matrixWorld.elements[i]) < 0.0005,
    )
    if ((lowPower || shot) && fixed && !walking && mode !== 'Cinema') {
      renderer.getDrawingBufferSize(pixels)
      const original = scene.background
      if (
        ms >= refreshAt ||
        cache.width !== pixels.x ||
        cache.height !== pixels.y
      ) {
        cache.setSize(pixels.x, pixels.y)
        camera.layers.set(0)
        renderer.setRenderTarget(cache)
        renderer.render(scene, camera)
        renderer.setRenderTarget(null)
        refreshAt = ms + 3600
      }
      scene.background = cache.texture
      camera.layers.set(1)
      renderer.shadowMap.needsUpdate = false
      renderer.render(scene, camera)
      camera.layers.enable(0)
      scene.background = original
    } else {
      renderer.render(scene, camera)
      lastCam.copy(camera.matrixWorld)
      refreshAt = 0
    }
    frames++
    if (!shot && frames % 15 === 0) {
      const fps = 15000 / (ms - statsAt)
      statsAt = ms
      if (fps < 19) lowPower = true
      if (!reduced && fps < 22 && ratio > 0.72 && frames > 15) {
        ratio = Math.max(0.72, ratio * 0.83)
        renderer.setPixelRatio(ratio)
      }
      canvas.dataset.fps = String(Math.round(fps))
      canvas.dataset.draws = String(renderer.info.render.calls)
    }
    if (frames === 1) document.getElementById('loading').hidden = true
  }
  resize()
  requestAnimationFrame(render)
  return {
    change,
    set,
    art,
    resize,
    vertical(v) {
      shot = v
      resize()
    },
    get mode() {
      return mode
    },
  }
}
