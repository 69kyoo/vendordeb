import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Demo, TAKES } from '../src/sim/cinema'
import { addSolids, CollisionWorld } from '../src/sim/collision'
import { ROUTES } from '../src/sim/game'
import { Player } from '../src/sim/player'
import { cleanSettings } from '../src/settings'
import { inPolygon, segDist } from '../src/sim/geo'
import type { CityData, P2 } from '../src/sim/types'
import { churchWorld } from '../src/sim/world/church'
import { buildFountain } from '../src/sim/world/fountain'
import { openMap } from '../src/sim/world/map'

const R = 0.36, city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, fountain = buildFountain(city), PHOENIX: P2 = [-18.4, -63.5]
/** `W` is the collision world of the simulator; `open` is the same without the barriers that can be vaulted; `basins` holds only the fountains. */
const W = new CollisionWorld(), open = new CollisionWorld(), basins = new CollisionWorld()
const addFountains = (w: CollisionWorld) => { fountain.walls.forEach((q) => w.addPolygon(q.p, q.top)); fountain.lines.forEach(({ l, top }) => l.slice(1).forEach((q, i) => w.addSegment(l[i], q, top))) }
beforeAll(async () => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} }); addFountains(basins)
  const b = readFileSync('public/data/map.vdm'), { head } = await openMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)
  for (const w of [W, open]) {
    for (const h of city.buildings) { w.addPolygon(h.p); h.holes?.forEach((q) => w.addPolygon(q)); w.addFootprint(h.p, h.holes) } w.addPolygon(city.church); w.addFootprint(city.church)
    addFountains(w); addSolids(w, head.solids)
    for (const [x, y, a] of city.furniture.bench) { const u = [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2)], v = [Math.sin(a + Math.PI / 2), -Math.cos(a + Math.PI / 2)]; w.addPolygon([[-0.9, -0.2], [0.9, -0.2], [0.9, 0.3], [-0.9, 0.3]].map(([k, o]) => [x + u[0] * k + v[0] * o, y + u[1] * k + v[1] * o] as P2), 0.47) }
    for (const u of [2.65, 7.85, 13.15, 15.72, 21.9]) for (const k of [-1, 1]) w.addDisc(...churchWorld(k * u, 0.1), 1); for (const [x, y] of city.trees) w.addDisc(x, y, 0.28) // trunks, as thick as in vegetation.ts
    w.bounds = { x0: -330, x1: 330, y0: -400, y1: 330 }
  }
  city.beds.forEach((q) => W.addBarrier(q, 0.8, true))
  for (const [set, h] of [[city.fences, 1.4], [city.hedges, 1.12]] as const) for (const l of set) for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) < 90) W.addBarrier([l[i], l[i + 1]], h)
}, 20000)
afterAll(() => { vi.unstubAllGlobals() })
/** Walks straight from a to b in steps of one frame and returns where the walker ends up. */
const walk = (w: CollisionWorld, a: P2, b: P2): P2 => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.07); let p = a; for (let i = 0; i < n; i++) p = w.move(p, (b[0] - a[0]) / n, (b[1] - a[1]) / n, R); return p }
const ring = (o: P2, r: number, deg: number): P2 => [o[0] + Math.cos((deg * Math.PI) / 180) * r, o[1] + Math.sin((deg * Math.PI) / 180) * r]

describe('fountains and paths', () => {
  it('has no fountain on the straight way of any take behind the menu', () => {
    const hit: string[] = []; TAKES.forEach(({ path }, n) => path.slice(1).forEach((b, i) => { const a = path[i], m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1); for (let k = 0; k <= m; k++) { const x = a[0] + ((b[0] - a[0]) * k) / m, y = a[1] + ((b[1] - a[1]) * k) / m; if (!basins.clear(x, y, R)) hit.push(`take ${n}, leg ${i}: ${x.toFixed(1)},${y.toFixed(1)}`) } })); expect(hit).toEqual([])
  })
  it('keeps every corner of the takes free of all obstacles', () => { const hit = TAKES.flatMap(({ path }, n) => path.filter((p) => !open.clear(p[0], p[1], R)).map((p) => `take ${n}: ${p}`)); expect(hit).toEqual([]) })
  // the straight lines graze some benches and a lamp post; what counts is that the runner gets past them without losing speed
  it('lets the runner through every take at speed, with fountains, benches and trees in place', () => {
    const s = cleanSettings({} as any); TAKES.forEach((take, n) => {
      const P = new Player(new THREE.PerspectiveCamera(), W, () => 0, () => s, () => false, () => false), D = new Demo(P, W, () => 0, () => {}, [take]); let t = 0, slow = Infinity; while (t < 16 && D.steer(1 / 60)) { P.update(1 / 60); t += 1 / 60; slow = Math.min(slow, P.speed) }
      const end = take.path[take.path.length - 1]; expect(Math.hypot(P.pos[0] - end[0], P.pos[1] - end[1]), `take ${n} stopped at ${P.pos}`).toBeLessThan(3); expect(slow, `slowest moment of take ${n}`).toBeGreaterThan(3)
    })
  })
  it('keeps every gate of the timed runs free', () => { const hit = ROUTES.flatMap((r) => r.points.filter((p) => !open.clear(p[0], p[1], R)).map((p) => `${r.id}: ${p}`)); expect(hit).toEqual([]) })
})
describe('fountain basins', () => {
  it('stops a walker at the rim of the south-east pool from every side', () => {
    const pool = fountain.walls[1].p, mid = pool.reduce((s, p) => [s[0] + p[0] / pool.length, s[1] + p[1] / pool.length] as P2, [0, 0] as P2); expect(Math.hypot(mid[0] - 39.6, mid[1] + 108)).toBeLessThan(1)
    for (let a = 0; a < 360; a += 30) { for (const w of [basins, open]) { const p = walk(w, ring(mid, 10, a), mid); expect(Math.min(...pool.map((q, i) => segDist(p[0], p[1], q, pool[(i + 1) % pool.length])[0])), `from ${a} degrees, ended at ${p}`).toBeCloseTo(R, 2); expect(inPolygon(p[0], p[1], pool), `from ${a} degrees, ended at ${p}`).toBe(false) } }
  })
  it('stops a walker at the raised basin of the Phoenix fountain', () => { for (let a = 120; a <= 190; a += 10) { for (const w of [basins, open]) { const p = walk(w, ring(PHOENIX, 13, a), ring(PHOENIX, 5, a)); expect(Math.hypot(p[0] - PHOENIX[0], p[1] - PHOENIX[1]), `from ${a} degrees, ended at ${p}`).toBeCloseTo(9.1 + R, 1) } } })
})
describe('fountain jets', () => {
  it('has finite drops that never fall below the ground', () => {
    const { mesh, update } = fountain, m = new THREE.Matrix4(); expect(mesh.count).toBeGreaterThan(500)
    for (const t of [0, 0.37, 1, 7.77, 123.4, 3600]) { update(t); let low = Infinity, bad = 0; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); if (!m.elements.every(Number.isFinite)) bad++; low = Math.min(low, m.elements[13]) } expect(bad, `t=${t}`).toBe(0); expect(low, `t=${t}`).toBeGreaterThanOrEqual(0) }
  })
})
