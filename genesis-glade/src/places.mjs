export const places = {
  garden: [0, 0],
  home: [-3.6, -4],
  bedroom: [-7.4, -4],
  studio: [1.4, -4],
  lab: [5.3, -4],
  library: [8.7, -4],
  music: [-8, 1.8],
  lake: [4, 3.4],
  forest: [-4.4, 4.1],
  meadow: [8.7, 1.1],
}
export const labels = {
  garden: 'Sunflower garden',
  home: 'Living room',
  bedroom: 'Bedroom',
  studio: 'Art studio',
  lab: 'Computer lab',
  library: 'Library',
  music: 'Music pavilion',
  lake: 'Lily lake',
  forest: 'Cedar wood',
  meadow: 'East meadow',
}
export const actionSites = {
  art: 'studio',
  develop: 'lab',
  code: 'lab',
  music: 'music',
  research: 'library',
  model: 'studio',
  invention: 'lab',
}
export function weather(at) {
  const n = Math.floor(at / 1800000),
    w = (Math.sin(n * 23.71) * 4812.77) % 1
  return w > 0.65 ? 'Rain' : w < -0.55 ? 'Mist' : 'Clear'
}
export const modules = [
  'cottage',
  'tree',
  'lantern',
  'bench',
  'windmill',
  'greenhouse',
  'pond',
  'flower',
  'plot',
  'poetry',
  'blueprint',
  'calculator',
  'synth',
  'sculpture',
  'notebook',
]
export const tools = {
  poetry: 'write',
  blueprint: 'invention',
  calculator: 'code',
  synth: 'music',
  sculpture: 'model',
  notebook: 'write',
}
export const objectTypes = ['box', 'sphere', 'cone', 'cylinder']
export const position = (state, site) =>
  Object.hasOwn(places, site)
    ? places[site]
    : state.objects.find((o) => o.site === site)?.at
export function stations(state) {
  return [...Object.keys(places), ...state.objects.map((o) => o.site)]
}

// The renderer and the model read the same garden coordinates. These describe the
// environment, never the inhabitant's interpretation, feelings or intentions.
export const sunflowers = Array.from({ length: 8 }, (_, i) => [
  (i % 2 ? 1 : -1) * (1.36 + 0.47 * Math.floor(i / 2)),
  -1.09 + Math.sin(i * 2) * 0.39,
])
export const meadowPlants = [
  [8.1, 0.81, 1.2, '#ffd866'],
  [8.43, 0.75, 0.9, '#e28cb8'],
  [8.36, 1.65, 1.35, '#fff4cc'],
  [8.94, 1.73, 1, '#ffa463'],
  [9.23, 1.02, 1.25, '#b390fa'],
]
export const equipment = {
  garden:
    'Yellow flowers with five petals, mixed low flowers, clay pots, paths and fruit trees',
  home: 'Sofa, cushions, terracotta rug, window and potted plant',
  bedroom: 'Bed, green striped quilt, pillow, lantern',
  studio: 'Easel, canvas, five paint pots and a wooden worktable',
  lab: 'Monitor, keyboard, QuickJS with test runner, plots and virtual project files',
  library: 'Shelves, books, writing table and public article search',
  music: 'Keyboard and a timber pavilion',
  lake: 'Nine planks form a jetty. Lily pads, reeds, glints and stones surround the water',
  forest: 'A grove of broadleaf and conifer trees',
  meadow: 'Bench and lantern overlooking the water',
}
export function sense(w, now) {
  const at = position(w, w.site)
  return {
    at,
    local: equipment[w.site] || w.objects.find((x) => x.site === w.site)?.kind,
    ...(w.site === 'meadow'
      ? {
          flowers: meadowPlants.map(([x, z, s, color]) => ({
            x,
            z,
            petals: 5,
            stemHeight: +(s * 0.34).toFixed(3),
            color,
          })),
          measurement:
            'Scene geometry in world units. These positions repeat on every observation unless the world changes.',
        }
      : {}),
    daylight:
      Math.round(
        Math.max(0, Math.sin(((((now / 3600000) % 24) - 6) * Math.PI) / 12)) *
          100,
      ) / 100,
    ...(w.site === 'garden'
      ? {
          tallYellowFlowerXZ: sunflowers.map((p) =>
            p.map((x) => +x.toFixed(2)),
          ),
        }
      : {}),
    nearby: Object.entries(places)
      .filter(([k]) => k !== w.site)
      .map(([k, v]) => [k, +Math.hypot(at[0] - v[0], at[1] - v[1]).toFixed(1)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3),
    additions: w.objects.slice(-5).map((o) => [o.site, o.kind]),
  }
}
