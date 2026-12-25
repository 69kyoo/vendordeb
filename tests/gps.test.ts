import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { landmarks } from '../src/sim/game'
import { inPolygon } from '../src/sim/geo'
import { Gps, Navigator } from '../src/sim/gps'
import type { CityData, P2 } from '../src/sim/types'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, gps = new Gps(city), START: P2 = [15, 3]
const walk = (l: P2[], f: (p: P2) => void) => { for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.05) f([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]) }
const len = (l: P2[]) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0)
describe('gps', () => {
  it('finds a way on foot to every place and never leads through a house', () => {
    for (const p of landmarks(city, [-10, 48])) {
      const l = gps.route(START, [p.x, p.y]), e = l[l.length - 1]; expect(Math.hypot(e[0] - p.x, e[1] - p.y), p.id).toBeLessThan(p.r); let bad = 0, n = 0; const deep = city.buildings.filter((b) => b.p.some((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < 900))
      walk(l.slice(0, -1), (q) => { n++; if (deep.some((b) => inPolygon(q[0], q[1], b.p) && !b.holes?.some((h) => inPolygon(q[0], q[1], h)))) bad++ }); expect(bad / Math.max(1, n), p.id).toBeLessThan(0.03); expect(len(l)).toBeLessThan(Math.hypot(p.x - START[0], p.y - START[1]) * 3 + 40)
    }
  })
  it('ends outside when the goal lies in a house', () => { const l = gps.route(START, [310, 200]), [x, y] = l[l.length - 1]; expect(inPolygon(x, y, city.buildings.find((b) => b.id === 135802973)!.p)).toBe(false) })
  it('shortens the line while walking along it and plans anew after a wrong turn', () => {
    const n = new Navigator(gps), goal: P2 = [-106, -240]; n.update(START, goal); const all = n.left; expect(all).toBeGreaterThan(250); const mid = n.line[2]; n.update(mid, goal); expect(n.left).toBeLessThan(all); n.update([120, -70], goal); expect(n.line[0]).toEqual([120, -70]); n.update(START); expect(n.line).toHaveLength(0)
  })
  it('answers quickly enough to run between two frames', () => { const t = performance.now(); for (let i = 0; i < 5; i++) gps.route([-300, -380], [400, 450]); expect((performance.now() - t) / 5).toBeLessThan(120) })
})
