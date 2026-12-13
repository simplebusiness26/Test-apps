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
  garden: 'Central command',
  home: 'Founder 01',
  bedroom: 'Founder 02',
  studio: 'Production',
  lab: 'Engineering',
  library: 'Market research',
  music: 'Finance',
  lake: 'Customer delivery',
  forest: 'Sales',
  meadow: 'Shared resources',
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

// Stable legacy location keys preserve all old routes. There are no outdoor resources.
export const meadowPlants = []
export const equipment = Object.fromEntries(
  Object.entries(labels).map(([k, v]) => [k, v + ' · MyMainframe workstation']),
)
export function sense(w) {
  const at = position(w, w.site) || places.garden
  return {
    at,
    local: equipment[w.site] || 'Archived location',
    flowers: [],
    nearby: Object.entries(places)
      .filter(([k]) => k !== w.site)
      .map(([k, v]) => [
        labels[k],
        +Math.hypot(at[0] - v[0], at[1] - v[1]).toFixed(1),
      ])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 3),
  }
}
