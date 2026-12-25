import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Arrival, ARRIVAL, Demo, TAKES } from '../src/sim/cinema'
import { addSolids, CollisionWorld } from '../src/sim/collision'
import { EYE, Player } from '../src/sim/player'
import { cleanSettings } from '../src/settings'
import type { CityData } from '../src/sim/types'
import { churchWorld } from '../src/sim/world/church'
import { openMap } from '../src/sim/world/map'

const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData, W = new CollisionWorld(), START = churchWorld(1.5, 50), YAW = Math.atan2(0.347, 0.938)
beforeAll(async () => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
  const b = readFileSync('public/data/map.vdm'), { head } = await openMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); addSolids(W, head.solids)
  for (const h of city.buildings) { W.addPolygon(h.p); W.addFootprint(h.p, h.holes) } W.addPolygon(city.church); W.addFootprint(city.church); city.beds.forEach((q) => W.addBarrier(q, 0.8, true)); W.bounds = { x0: -330, x1: 330, y0: -400, y1: 330 }
  for (const [set, h] of [[city.fences, 1.4], [city.hedges, 1.12]] as const) for (const l of set) for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) < 90) W.addBarrier([l[i], l[i + 1]], h)
}, 20000)
const camera = () => new THREE.PerspectiveCamera(50, 16 / 9), S = cleanSettings({} as any)

describe('game behind the menu', () => {
  it('runs every take to its end with the real movement, vaulting at least one hedge', () => {
    TAKES.forEach((take, n) => {
      const cam = camera(), P = new Player(cam, W, () => 0, () => S, () => false, () => false), D = new Demo(P, W, () => 0, () => {}, [take]); let vaults = 0, t = 0; P.onVault = () => { vaults++ }
      while (t < 16 && D.steer(1 / 60)) { P.update(1 / 60); D.film(cam, 1 / 60, t); t += 1 / 60; expect(W.inBuilding(cam.position.x, -cam.position.z), `camera of take ${n} indoors`).toBe(false) }
      const end = take.path[take.path.length - 1]; expect(Math.hypot(P.pos[0] - end[0], P.pos[1] - end[1]), `take ${n}`).toBeLessThan(3); expect(vaults, `take ${n}`).toBeGreaterThan(0); expect(t).toBeLessThan(13)
    })
  })
})
describe('arrival', () => {
  const fly = (dt: number) => { const cam = camera(); cam.position.set(-3, 1.4, 12); cam.lookAt(0, 1, -40); const from = cam.position.clone(), A = new Arrival(cam, START, YAW), eye = new THREE.Vector3(START[0], EYE, -START[1]), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.17, YAW, 0, 'YXZ')), path: THREE.Vector3[] = [from]; while (!A.done) { cam.position.copy(eye); cam.quaternion.copy(q); A.film(cam, dt); path.push(cam.position.clone()) } return { cam, path, eye, q } }
  it('starts where the menu was looking from and ends exactly in the player\'s eyes', () => { const { cam, path, eye, q } = fly(1 / 60); expect(path[1].distanceTo(path[0])).toBeLessThan(0.1); expect(cam.position.distanceTo(eye)).toBeLessThan(1e-6); expect(cam.quaternion.angleTo(q)).toBeLessThan(1e-3) })
  it('never jumps and never goes underground', () => { const { path } = fly(1 / 60); let v = 0; for (let i = 1; i < path.length; i++) { const d = path[i].distanceTo(path[i - 1]) * 60; expect(Math.abs(d - v)).toBeLessThan(6); v = d; expect(path[i].y).toBeGreaterThan(0.6) } expect(Math.max(...path.map((p) => p.y))).toBeGreaterThan(70); expect(path.length / 60).toBeCloseTo(ARRIVAL.end, 0) })
})
