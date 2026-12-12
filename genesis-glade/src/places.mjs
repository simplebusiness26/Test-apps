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
