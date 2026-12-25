import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { landmarks } from '../src/sim/game'
import type { CityData } from '../src/sim/types'
import { AREA, hold, kindOf, MAX_ZOOM, minZoom, streetLabels, zoomAt } from '../src/ui/atlas'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, W = 1440, H = 810
describe('map', () => {
  it('names real streets only, once each, inside the area and never upside down', () => {
    const l = streetLabels(city.streets), names = new Set(city.streets.map((s) => s[0])); expect(l.length).toBeGreaterThan(8); expect(new Set(l.map((q) => q.name)).size).toBe(l.length)
    for (const q of l) { expect(names.has(q.name)).toBe(true); expect(Math.abs(q.a)).toBeLessThanOrEqual(Math.PI / 2 + 1e-9); expect(q.x).toBeGreaterThan(AREA.x0); expect(q.x).toBeLessThan(AREA.x1); expect(q.y).toBeGreaterThan(AREA.y0); expect(q.y).toBeLessThan(AREA.y1) }
  })
  it('has a fitting symbol for every place that is not a statue', () => { for (const l of landmarks(city, [0, 0])) if (!['kossuth', 'szabo', 'bocskai', 'csalad', 'csokonai'].includes(l.id)) expect(kindOf(l.id)[0], l.id).not.toBe('statue') })
  it('zooms about the pointer and stays on the map', () => {
    const a = { x: 10, y: -20, z: 3 }, b = zoomAt(a, 1.5, 200, -100, W, H); expect(b.z).toBeCloseTo(4.5); expect(b.x + 200 / b.z).toBeCloseTo(a.x + 200 / a.z); expect(b.y + 100 / b.z).toBeCloseTo(a.y + 100 / a.z)
    expect(zoomAt(a, 100, 0, 0, W, H).z).toBe(MAX_ZOOM); expect(zoomAt(a, 0.01, 0, 0, W, H).z).toBe(minZoom(W, H)); const far = hold({ x: 9000, y: -9000, z: 5 }, W, H); expect(far.x).toBeLessThan(AREA.x1); expect(far.y).toBeGreaterThan(AREA.y0)
  })
})
