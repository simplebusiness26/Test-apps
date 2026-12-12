// Raster sample of validated canvas shapes. Pixel centres, no antialiasing.
export function proof(art) {
  const palette = [art.background],
    rows = [],
    counts = new Map()
  for (let j = 0; j < 16; j++) {
    let row = ''
    for (let i = 0; i < 16; i++) {
      let c = art.background,
        x = (i + 0.5) * 6.25,
        y = (j + 0.5) * 6.25
      for (const o of art.shapes) {
        const a = x - o.x,
          b = y - o.y
        if (o.type === 'circle' && a * a + b * b <= o.r * o.r) c = o.color
        if (o.type === 'rect' && a >= 0 && b >= 0 && a < o.w && b < o.h)
          c = o.color
        if (o.type === 'line') {
          const dx = o.x2 - o.x,
            dy = o.y2 - o.y,
            t = Math.max(
              0,
              Math.min(1, (a * dx + b * dy) / (dx * dx + dy * dy || 1)),
            )
          if ((a - t * dx) ** 2 + (b - t * dy) ** 2 <= o.width ** 2 / 4)
            c = o.color
        }
      }
      if (!palette.includes(c)) palette.push(c)
      counts.set(c, (counts.get(c) || 0) + 1)
      row += '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqr'[
        palette.indexOf(c)
      ]
    }
    rows.push(row)
  }
  return {
    palette,
    rows,
    foregroundPixels: 256 - (counts.get(art.background) || 0),
  }
}
