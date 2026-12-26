import { BOUNDS } from '../src/sim/bounds'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Arrival, ARRIVAL, ROUND, Vigil } from '../src/sim/cinema'
import { addSolids, CollisionWorld } from '../src/sim/collision'
import { EYE, Player } from '../src/sim/player'
import { cleanSettings } from '../src/settings'
import type { CityData } from '../src/sim/types'
import { DUSK, daybreak, SKIES } from '../src/sim/sky'
import { churchWorld } from '../src/sim/world/church'
import { openMap } from '../src/sim/world/map'

const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, W = new CollisionWorld(), START = churchWorld(1.5, 50), YAW = Math.atan2(0.347, 0.938)
beforeAll(async () => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
  const b = readFileSync('public/data/map.vdm'), { head } = await openMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); addSolids(W, head.solids)
  for (const h of city.buildings) { W.addPolygon(h.p); W.addFootprint(h.p, h.holes) } W.addPolygon(city.church); W.addFootprint(city.church); city.beds.forEach((q) => W.addBarrier(q, 0.8, true)); W.bounds = { ...BOUNDS }
  for (const [set, h] of [[city.fences, 1.4], [city.hedges, 1.12]] as const) for (const l of set) for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) < 90) W.addBarrier([l[i], l[i + 1]], h)
}, 20000)
const camera = () => new THREE.PerspectiveCamera(50, 16 / 9), S = cleanSettings({} as any)

describe('picture behind the menu', () => {
  const watch = () => {
    const cam = camera(), P = new Player(cam, W, () => 0, () => S, () => false, () => false), V = new Vigil(P, () => 0, START, YAW), p: THREE.Vector3[] = [], q: THREE.Quaternion[] = [], x: number[] = []
    for (let i = 0; i <= ROUND * 60; i++) { V.steer(1 / 60); P.update(1 / 60); V.film(cam, 1 / 60); cam.fov = V.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); p.push(cam.position.clone()); q.push(cam.quaternion.clone()); x.push(new THREE.Vector3(START[0], 1, -START[1]).project(cam).x) } return { P, V, p, q, x }
  }
  it('never cuts, jerks or hurries, and closes its ring', () => {
    const { p, q } = watch(); let v = p[1].clone().sub(p[0]).multiplyScalar(60); for (let i = 2; i < p.length; i++) { const w = p[i].clone().sub(p[i - 1]).multiplyScalar(60); expect(w.length()).toBeLessThan(1.6); expect(w.distanceTo(v) * 60, `jerk at ${i / 60} s`).toBeLessThan(0.6); expect((q[i].angleTo(q[i - 1]) * 60 * 180) / Math.PI, `turn at ${i / 60} s`).toBeLessThan(12); v = w }
    expect(p[p.length - 1].distanceTo(p[0])).toBeLessThan(0.05)
  })
  it('leaves the figure standing on the start line, clear of the buttons', () => { const { P, x } = watch(); expect(Math.hypot(P.pos[0] - START[0], P.pos[1] - START[1])).toBeLessThan(1e-9); expect(P.gait).toBe('idle'); expect(Math.max(...x)).toBeLessThan(-0.5); expect(Math.min(...x)).toBeGreaterThan(-0.85) })
  it('keeps the camera out of walls, trees and the ground', () => { const { p } = watch(), hit: string[] = []; p.forEach((c, i) => { if (c.y < 0.4 || W.inBuilding(c.x, -c.z)) hit.push(`wall or ground at ${i / 60} s`); for (const [x, y, , h] of city.trees) if (Math.hypot(c.x - x, -c.z - y) < (c.y > 2 ? h * 0.35 : 0.6)) hit.push(`tree ${x}, ${y} at ${i / 60} s`); for (const k of Object.keys(city.furniture).filter((n) => n.startsWith('lamp'))) for (const [x, y] of city.furniture[k]) if (Math.hypot(c.x - x, -c.z - y) < 2) hit.push(`lamp ${x}, ${y} at ${i / 60} s`) }); expect(hit).toEqual([]) })
})
describe('daybreak', () => {
  it('leads from the blue hour to the plain day without moving the sun', () => { for (const [k, s] of [[0, DUSK], [1, SKIES.golden]] as const) for (const [n, v] of Object.entries(daybreak(SKIES.golden, k))) { const w = (s as any)[n]; if (typeof v === 'number') expect(v, n).toBeCloseTo(w, 6); else expect(v, n).toBe(w) } for (let k = 0; k <= 1; k += 0.05) { const s = daybreak(SKIES.golden, k); expect([s.az, s.el]).toEqual([SKIES.golden.az, SKIES.golden.el]) } })
  it('has no step at the red of dawn', () => { const a = daybreak(SKIES.golden, 0.4499), b = daybreak(SKIES.golden, 0.4501); for (const n of ['sun', 'env', 'exposure', 'density', 'flood'] as const) expect(Math.abs(a[n] - b[n])).toBeLessThan(0.01) })
})
describe('arrival', () => {
  const fly = (dt: number) => { const cam = camera(); cam.position.set(-3, 1.4, 12); cam.lookAt(0, 1, -40); const from = cam.position.clone(), A = new Arrival(cam, START, YAW), eye = new THREE.Vector3(START[0], EYE, -START[1]), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.17, YAW, 0, 'YXZ')), path: THREE.Vector3[] = [from]; while (!A.done) { cam.position.copy(eye); cam.quaternion.copy(q); A.film(cam, dt); path.push(cam.position.clone()) } return { cam, path, eye, q } }
  it('starts where the menu was looking from and ends exactly in the player\'s eyes', () => { const { cam, path, eye, q } = fly(1 / 60); expect(path[1].distanceTo(path[0])).toBeLessThan(0.1); expect(cam.position.distanceTo(eye)).toBeLessThan(1e-6); expect(cam.quaternion.angleTo(q)).toBeLessThan(1e-3) })
  it('never jumps and never goes underground', () => { const { path } = fly(1 / 60); let v = 0; for (let i = 1; i < path.length; i++) { const d = path[i].distanceTo(path[i - 1]) * 60; expect(Math.abs(d - v)).toBeLessThan(6); v = d; expect(path[i].y).toBeGreaterThan(0.6) } expect(Math.max(...path.map((p) => p.y))).toBeGreaterThan(70); expect(path.length / 60).toBeCloseTo(ARRIVAL.end, 0) })
  it('takes off clear of the lamp posts from anywhere in the loop', () => {
    const hit = new Set<string>(), lamps = Object.keys(city.furniture).filter((n) => n.startsWith('lamp')).flatMap((n) => city.furniture[n]) as number[][]
    for (let t = 0; t < ROUND; t++) { const cam = camera(), V = new Vigil(new Player(cam, W, () => 0, () => S, () => false, () => false), () => 0, START, YAW); V.t = t; V.film(cam, 0); V.steer(1 / 60); V.film(cam, 1 / 60); const A = new Arrival(cam, START, YAW, V.speed), p = new THREE.Vector3(); for (let u = 0; u < 3; u += 1 / 60) { A.point(u, p); expect(p.y).toBeGreaterThan(0.4); if (p.y < 10.5) for (const [x, y] of lamps) if (Math.hypot(p.x - x, -p.z - y) < 1.9) hit.add(`${x}, ${y} from ${t} s`) } }
    expect([...hit]).toEqual([])
  })
})
