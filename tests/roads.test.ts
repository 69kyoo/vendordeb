import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BOUNDS } from '../src/sim/bounds'
import { inPolygon, segDist } from '../src/sim/geo'
import { ROUTES } from '../src/sim/game'
import type { CityData, P2 } from '../src/sim/types'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, road = (x: number, y: number) => city.regions.road.some((p) => inPolygon(x, y, p[0]) && !p.slice(1).some((h) => inPolygon(x, y, h)))
const within = ([x, y]: P2) => x > BOUNDS.x0 && x < BOUNDS.x1 && y > BOUNDS.y0 && y < BOUNDS.y1, named = (n: string) => city.roads.filter((r) => r.name.startsWith(n) && r.l.some(within))
/** Width of the asphalt at a point of a road, measured across it. */
const across = (r: CityData['roads'][0], i: number, t: number) => { const a = r.l[i], b = r.l[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let w = 0; for (const s of [-1, 1]) for (let d = 0.1; d < 20 && road(x - ((b[1] - a[1]) / L) * d * s, y + ((b[0] - a[0]) / L) * d * s); d += 0.2) w += 0.2; return w }

describe('roads', () => {
  it('gives every lane a believable width and says where the number comes from', () => { expect(city.roads.length).toBeGreaterThan(80); for (const r of city.roads) { expect(['osm', 'imagery', 'estimated']).toContain(r.src); expect(r.lanes).toBeGreaterThanOrEqual(1); expect(r.lw).toBeGreaterThanOrEqual(2.75); expect(r.lw).toBeLessThanOrEqual(3.75); expect(r.w).toBeGreaterThanOrEqual(r.lanes * r.lw) } })
  it('keeps the lane numbers tagged in OpenStreetMap', () => { const osm = JSON.parse(readFileSync('data/osm-extract.json', 'utf8')).elements as { id: number; tags?: Record<string, string> }[], tag = new Map(osm.filter((e) => e.tags?.lanes).map((e) => [e.id, +e.tags!.lanes])); let n = 0; for (const r of city.roads) if (tag.has(r.id)) { expect(r.lanes, r.name).toBe(tag.get(r.id)); n++ } expect(n).toBeGreaterThan(15) })
  it('builds the main roads as wide as they are', () => {
    expect(Math.max(...named('Hunyadi').map((r) => r.lanes))).toBe(6); expect(Math.max(...named('Rákóczi').map((r) => r.lanes))).toBe(6); expect(Math.max(...named('Hatvan').map((r) => r.lanes))).toBe(4)
    for (const id of [1014317983, 299974025, 83897642, 736847162]) { const r = city.roads.find((q) => q.id === id)!, w: number[] = []; for (let i = 0; i + 1 < r.l.length; i++) for (const t of [0.35, 0.5, 0.65]) { const p: P2 = [r.l[i][0] + (r.l[i + 1][0] - r.l[i][0]) * t, r.l[i][1] + (r.l[i + 1][1] - r.l[i][1]) * t]; if (within(p)) w.push(across(r, i, t)) } w.sort((a, b) => a - b); expect(w[w.length >> 1], r.name).toBeGreaterThan(r.lanes * 2.75) }
  })
  it('leaves nothing standing on the carriageway', () => {
    for (const [x, y] of city.trees) expect(road(x, y), `tree at ${x}, ${y}`).toBe(false)
    for (const [k, l] of Object.entries(city.furniture)) if (!['memorial'].includes(k)) for (const f of l) expect(road(f[0], f[1]), `${k} at ${f[0]}, ${f[1]}`).toBe(false)
    for (const b of city.buildings) for (const [x, y] of b.p) expect(road(x, y), `building ${b.id}`).toBe(false)
  })
  it('paints only on asphalt', () => { for (const [k, l] of city.marks) if (l.some(within)) for (const p of l) if (within(p)) expect(road(...p), `${k} at ${p}`).toBe(true); for (const [x, y] of city.arrows) if (within([x, y])) expect(road(x, y)).toBe(true); expect(new Set(city.marks.map((m) => m[0]))).toEqual(new Set(['dash', 'solid', 'double', 'stop', 'bay', 'bus'])) })
  it('keeps the start of every run off the main roads', () => { for (const r of ROUTES) { const [x, y] = r.points[0], near = city.roads.filter((q) => q.lanes >= 4).some((q) => q.l.slice(1).some((b, i) => segDist(x, y, q.l[i], b)[0] < q.w / 2)); expect(near, r.id).toBe(false) } })
})
