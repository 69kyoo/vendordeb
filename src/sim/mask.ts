import type { CityData } from './types'
/** Low-resolution raster of the ground regions, for cheap "what am I standing on" lookups. */
export class GroundMask {
  static readonly RES = 0.4; static readonly X0 = -430; static readonly Y1 = 480
  readonly w = 2150; readonly h = 2400; readonly data: Uint8Array; readonly names: string[]
  constructor(c: CityData) {
    this.names = ['', ...Object.keys(c.regions)]
    const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h
    const g = cv.getContext('2d', { willReadFrequently: true })!
    this.names.forEach((n, i) => {
      if (!i) return
      g.fillStyle = `rgb(${i * 8},0,0)`; g.beginPath()
      for (const p of c.regions[n]) for (const r of p) { r.forEach(([x, y], k) => { const a = (x - GroundMask.X0) / GroundMask.RES, b = (GroundMask.Y1 - y) / GroundMask.RES; k ? g.lineTo(a, b) : g.moveTo(a, b) }); g.closePath() }
      g.fill('evenodd')
    })
    const d = g.getImageData(0, 0, this.w, this.h).data; this.data = new Uint8Array(this.w * this.h)
    for (let i = 0; i < this.data.length; i++) this.data[i] = Math.round(d[i * 4] / 8)
  }
  at(x: number, y: number) {
    const a = Math.floor((x - GroundMask.X0) / GroundMask.RES), b = Math.floor((GroundMask.Y1 - y) / GroundMask.RES)
    return a < 0 || b < 0 || a >= this.w || b >= this.h ? '' : this.names[this.data[b * this.w + a]] ?? ''
  }
}
