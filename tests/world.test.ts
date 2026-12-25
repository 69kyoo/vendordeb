import { readFileSync } from 'node:fs'
import { BOUNDS } from '../src/sim/bounds'
import { describe, expect, it } from 'vitest'
import { addSolids, CollisionWorld } from '../src/sim/collision'
import { inPolygon, segDist, smoothLine, toLatLon, toLocal } from '../src/sim/geo'
import type { CityData, P2 } from '../src/sim/types'
import { ROUTES } from '../src/sim/game'
import { openMap, TownMap } from '../src/sim/world/map'
import * as THREE from 'three'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData
const START: P2 = [11.3, 13.4]

describe('geography', () => {
  it('converts both ways between WGS84 and local metres', () => { const [x, y] = toLocal(47.533, 21.6255), p = toLatLon(x, y) as any; const v = Array.isArray(p) ? p : [p.lon ?? p.lng, p.lat]; expect(Math.min(...v.map((q: number) => Math.abs(q - 21.6255)))).toBeLessThan(1e-6); expect(Math.min(...v.map((q: number) => Math.abs(q - 47.533)))).toBeLessThan(1e-6) })
  it('puts the Great Church at its real position', () => { const c = city.church.reduce((s, p) => [s[0] + p[0] / city.church.length, s[1] + p[1] / city.church.length], [0, 0]); const [x, y] = toLocal(47.5322, 21.6243); expect(Math.hypot(c[0] - x, c[1] - y)).toBeLessThan(25) })
  it('smooths rails through their surveyed points', () => { const l: P2[] = [[0, 0], [0, 20], [10, 40], [30, 50]], s = smoothLine(l); for (const p of l) expect(s.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)).toBe(true); for (let i = 1; i < s.length; i++) expect(Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1])).toBeLessThan(3) })
})
describe('collision', () => {
  const box: P2[] = [[0, 0], [10, 0], [10, 0.1], [0, 0.1]]
  it('stops at a thin wall, even in one long frame', () => { const w = new CollisionWorld(); w.addPolygon(box); const p = w.move([5, -3], 0, 9, 0.36); expect(p[1]).toBeLessThanOrEqual(-0.35) })
  it('slides along walls', () => { const w = new CollisionWorld(); w.addPolygon(box); const p = w.move([2, -0.5], 3, 1, 0.36); expect(p[0]).toBeGreaterThan(4); expect(p[1]).toBeLessThan(-0.3) })
  it('goes round lamp posts', () => { const w = new CollisionWorld(); w.addDisc(0, 0, 0.3); const p = w.move([-2, 0.1], 4, 0, 0.36); expect(Math.hypot(...p)).toBeGreaterThanOrEqual(0.65) })
  it('never lets a random walker into a real building or the church', () => {
    const w = new CollisionWorld(); for (const b of city.buildings) { w.addPolygon(b.p); b.holes?.forEach((h) => w.addPolygon(h)) } w.addPolygon(city.church); w.bounds = { ...BOUNDS }
    const solid = [...city.buildings.map((b) => [b.p, ...(b.holes ?? [])]), [city.church]]; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let k = 0; k < 24; k++) { let p = START, a = r() * 6.28; for (let i = 0; i < 2500; i++) { if (i % 90 === 0) a = r() * 6.28; p = w.move(p, Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.36) } const inB = solid.find((q) => inPolygon(p[0], p[1], q[0]) && !q.slice(1).some((h) => inPolygon(p[0], p[1], h))); expect(inB, `walker ${k} at ${p}`).toBeUndefined() }
  })
})
describe('data', () => {
  it('starts on open ground in front of the church', () => { expect(city.buildings.some((b) => inPolygon(...START, b.p))).toBe(false); const d = Math.min(...city.church.map((p, i) => segDist(...START, p, city.church[(i + 1) % city.church.length])[0])); expect(d).toBeGreaterThan(20); expect(d).toBeLessThan(60) })
  it('marks every building height as measured, levels or estimated', () => { for (const b of city.buildings) expect(['measured', 'levels', 'estimated']).toContain(b.src) })
  it('credits every photograph with author and licence', () => { for (const c of JSON.parse(readFileSync('public/data/credits.json', 'utf8'))) { expect(c.author).toBeTruthy(); expect(c.license).toMatch(/^(CC|Public domain|GPL)/); expect(c.page).toMatch(/^https:/) } })
})
describe('Blender map', () => {
  const file = async () => { const b = readFileSync('public/data/map.vdm'); return openMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) }
  it('unpacks every part without holes in the data', async () => {
    const f = await file(), mats = new Proxy({}, { get: () => new THREE.MeshBasicMaterial() }) as Record<string, THREE.Material>, rows = f.head.palette.length, t = new TownMap(f, mats); for (const _ of t.build()) { /* unpack */ }
    let tris = 0; const box = new THREE.Box3()
    t.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, n = g.attributes.position.count, x = g.index!; tris += x.count / 3; let top = 0; for (let i = 0; i < x.count; i++) top = Math.max(top, x.getX(i)); expect(top).toBeLessThan(n); for (let i = 0; i < n; i += 97) expect(g.attributes.pal.getX(i)).toBeLessThan(rows); if (!(m as THREE.InstancedMesh).isInstancedMesh) box.union(new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)).applyMatrix4(m.matrix)) })
    expect(tris).toBeGreaterThan(2e6); expect(box.max.y).toBeGreaterThan(55); expect(box.max.y).toBeLessThan(75)
  }, 20000)
  it('keeps the start and every gate free of obstacles', async () => { const { head } = await file(), w = new CollisionWorld(); addSolids(w, head.solids); for (const p of [START, ...ROUTES.flatMap((r) => r.points)]) expect(w.clear(p[0], p[1], 0.36)).toBe(true) })
})
