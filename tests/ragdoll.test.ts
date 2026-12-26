import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Body } from '../src/sim/body'
import { CollisionWorld } from '../src/sim/collision'
import { Player, RISE } from '../src/sim/player'
import type { Ragdoll } from '../src/sim/ragdoll'
import { Rig } from '../src/sim/trainer'
import { cleanSettings } from '../src/settings'
import type { P2, Settings } from '../src/sim/types'
const DT = 1 / 60, S = { ...cleanSettings({}), headBob: 0, smoothing: 0 } as Settings
beforeAll(() => {
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(function (this: GLTFLoader, url: string) { const b = readFileSync(`public/${url}`); return this.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '') })
  vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new THREE.Texture<HTMLImageElement>())
})
afterAll(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
/** The same order of work as in Simulator.tick. */
const make = async (W = new CollisionWorld(), ground: (x: number, y: number) => number = () => 0) => {
  const cam = new THREE.PerspectiveCamera(), p = new Player(cam, W, ground, () => S, () => true, () => true), body = await Body.load(new THREE.LoadingManager(), ground), rig = new Rig(W, ground); p.place([0, 0], 0); p.enabled = true; body.face(true)
  const step = (s: number, each?: () => void) => { for (let i = 0; i < Math.round(s * 60); i++) { const d = body.doll; if (p.limp && d) { d.update(DT); const m = d.middle; p.lie([m.x, -m.z], Math.max(ground(m.x, -m.z), m.y - 0.9)); if (d.done) p.getUp() } p.update(DT); body.update(p, DT); rig.update(cam, p, 'first', DT); each?.() } }
  const fall = (v = new THREE.Vector3(), whirl = 0.45) => { let n = 7; const rnd = () => ((n = (n * 16807) % 2147483647) / 2147483647), d = body.collapse(W); p.drop(); d.launch(v, whirl, 0.35, rnd); if (v.length() < 1.5) d.buckle(1); return d }
  const bone = (n: string) => { let o!: THREE.Object3D; body.group.traverse((b) => { if (b.name === `Bip01_${n}`) o = b }); return o.getWorldPosition(new THREE.Vector3()) }
  step(0.5); return { p, cam, body, step, fall, bone, W }
}
const BONES: [number, number][] = [[3, 4], [4, 5], [6, 7], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15], [6, 13], [3, 10], [0, 1], [1, 2]]
const knee = (d: Ragdoll, h: number) => { const t = d.p[h + 1].clone().sub(d.p[h]).normalize(), c = d.p[h + 2].clone().sub(d.p[h + 1]).normalize(); return c.dot(d.face[h]) - 0 * t.x }

describe('ragdoll', () => {
  const CASES: [string, THREE.Vector3, number][] = [['on the spot', new THREE.Vector3(), 0], ['sprinting', new THREE.Vector3(0, 0, -7.4), 0.45], ['thrown', new THREE.Vector3(3, 8, -9), 0.5], ['a deep fall', new THREE.Vector3(1, -18, -2), 0.4]]
  for (const [name, to, whirl] of CASES) it(`falls down, comes to rest and gets up again: ${name}`, async () => {
    const { p, step, fall, body, bone, cam } = await make(), d = fall(to, whirl), len = BONES.map(([a, b]) => d.p[a].distanceTo(d.p[b])); let t = 0, stretch = 0, low = 1, back = -1, top = 0
    while (p.limp && t < 15) { step(DT); t += DT; BONES.forEach(([a, b], i) => { stretch = Math.max(stretch, Math.abs(d.p[a].distanceTo(d.p[b]) / len[i] - 1)) }); for (const q of d.p) { expect(Number.isFinite(q.x + q.y + q.z)).toBe(true); low = Math.min(low, q.y); top = Math.max(top, q.y) } back = Math.max(back, knee(d, 6), knee(d, 13)) }
    expect(t, 'seconds down').toBeGreaterThan(0.9); expect(t).toBeLessThan(7); expect(stretch).toBeLessThan(0.16); expect(low).toBeGreaterThan(0.01); expect(back, 'knee bent the wrong way').toBeLessThan(0.45)
    expect(d.p[2].y, 'head').toBeLessThan(0.75); expect(d.p[1].y).toBeLessThan(0.7); expect(p.rise).toBeGreaterThan(0)
    let most = 0, last = bone('Head'); step(RISE + 1.2, () => { const h = bone('Head'); most = Math.max(most, h.distanceTo(last)); last = h }); expect(most, 'jump of the head in a frame').toBeLessThan(0.16); expect(last.y).toBeGreaterThan(1.45); expect(p.gait).toBe('idle'); expect(body.doll).toBeUndefined(); expect(cam.position.y).toBeCloseTo(1.69, 1)
  })
  it('draws the skeleton where the points are, without a jump at the start', async () => {
    const { p, step, fall, bone } = await make(), was = ['Head', 'L_Hand', 'R_Foot', 'Pelvis'].map(bone), d = fall(new THREE.Vector3(0, 0, -4)); step(DT); ['Head', 'L_Hand', 'R_Foot', 'Pelvis'].forEach((n, i) => expect(bone(n).distanceTo(was[i]), n).toBeLessThan(0.15))
    let off = 0; step(2, () => { for (const [n, i] of [['L_Hand', 5], ['R_Hand', 12], ['L_Foot', 8], ['R_Foot', 15], ['Neck', 1]] as const) if (p.limp) off = Math.max(off, bone(n).distanceTo(d.p[i])) }); expect(off).toBeLessThan(0.16)
  })
  it('does not pass walls, and lies on what is low', async () => {
    const W = new CollisionWorld(), wall: P2[] = [[-20, 2], [20, 2], [20, 2.4], [-20, 2.4]]; W.addPolygon(wall); const { p, step, fall } = await make(W), d = fall(new THREE.Vector3(0, 3, -14), 0.5); step(5, () => { for (const q of d.p) expect(-q.z).toBeLessThan(2.01) }); expect(p.limp).toBe(false); step(2); expect(W.clear(...p.pos, 0.5)).toBe(true)
    const B = new CollisionWorld(); B.addPolygon([[-3, 1], [3, 1], [3, 5], [-3, 5]], 0.5); const b = await make(B), e = b.fall(new THREE.Vector3(0, 7, -3), 0); b.step(3); expect(-e.middle.z).toBeGreaterThan(1); expect(e.middle.y).toBeGreaterThan(0.5); b.step(4); expect(B.clear(...b.p.pos, 0.5)).toBe(true)
  })
  it('lands on the bonnet of the car and slides off its side', async () => {
    const { step, fall } = await make(), d = fall(new THREE.Vector3(0, 7, -3.1), 0); d.car = { pos: [0, 3], yaw: Math.PI / 2, level: 0 }; let on = 0; step(1.6, () => { on = Math.max(on, d.p.filter((q) => Math.abs(q.x) < 2 && Math.abs(-q.z - 3) < 0.8 && q.y > 0.85).length); for (const q of d.p) expect(Number.isFinite(q.y)).toBe(true) }); expect(on).toBeGreaterThan(3)
  })
  it('takes stairs and kerbs', async () => { const g = (_: number, y: number) => Math.min(1.5, Math.max(0, Math.floor(y / 0.35) * 0.15)), { p, step, fall } = await make(undefined, g), d = fall(new THREE.Vector3(0, 1, -8)); step(6, () => { for (const q of d.p) expect(q.y - g(q.x, -q.z)).toBeGreaterThan(-0.2) }); expect(p.limp).toBe(false) })
  it('is over at once after a teleport', async () => { const { p, step, fall, body, bone } = await make(); fall(); step(0.4); p.place([30, 30], 1); step(0.2); expect(p.limp).toBe(false); expect(body.doll).toBeUndefined(); expect(bone('Head').y).toBeGreaterThan(1.45); expect(p.pos).toEqual([30, 30]) })
  it('moves the camera out of the eyes and back without a cut', async () => { const { p, cam, step, fall } = await make(); let was = cam.position.clone(), most = 0, far = 0; fall(new THREE.Vector3(0, 0, -5)); step(6, () => { most = Math.max(most, cam.position.distanceTo(was)); was = cam.position.clone(); far = Math.max(far, Math.hypot(cam.position.x - p.pos[0], -cam.position.z - p.pos[1])) }); expect(far).toBeGreaterThan(2); expect(most).toBeLessThan(0.3); expect(p.gait).toBe('idle') })
})
