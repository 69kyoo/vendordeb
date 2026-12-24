import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
import { CollisionWorld } from '../src/sim/collision'
import { CROUCH_EYE, EYE, Player, RUN, SPRINT, WALK } from '../src/sim/player'
import { KEYS, bind, cleanSettings } from '../src/settings'
import type { Settings } from '../src/sim/types'
const S = (o = {}) => ({ ...cleanSettings({}), headBob: 0, smoothing: 0, ...o }) as Settings
const make = (ground: (x: number, y: number) => number = () => 0, build: (w: CollisionWorld) => void = () => {}) => { const w = new CollisionWorld(), cam = new THREE.PerspectiveCamera(); build(w); const p = new Player(cam, w, ground, () => S(), () => true, () => true); p.place([0, 0], 0); p.enabled = true; p.running = false; return { p, cam } }
const run = (p: Player, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { p.update(1 / 60); each?.() } }

describe('movement', () => {
  let p: Player, cam: THREE.PerspectiveCamera
  beforeEach(() => ({ p, cam } = make()))
  it('has three gaits and gets up to speed gradually', () => {
    p.hold('forward'); p.update(1 / 60); expect(p.speed).toBeLessThan(0.6); run(p, 1); expect(p.speed).toBeCloseTo(WALK, 1); expect(p.gait).toBe('walk')
    p.running = true; run(p, 1); expect(p.speed).toBeCloseTo(RUN, 1); expect(p.gait).toBe('run')
    p.hold('sprint'); run(p, 1.5); expect(p.speed).toBeCloseTo(SPRINT, 1); expect(p.gait).toBe('sprint')
    p.hold('sprint', false); p.hold('forward', false); run(p, 0.8); expect(p.speed).toBeLessThan(0.05)
  })
  it('is not faster diagonally', () => { p.hold('forward'); p.hold('right'); run(p, 1); expect(p.speed).toBeLessThan(WALK + 0.02) })
  it('jumps about 0.6 m and lands softly on the ground', () => {
    const land = vi.fn(); p.onLand = land; let top = 0; p.hold('jump'); run(p, 1.2, () => (top = Math.max(top, p.feet))); expect(top).toBeGreaterThan(0.45); expect(top).toBeLessThan(0.75); expect(p.feet).toBe(0); expect(p.grounded).toBe(true); expect(land).toHaveBeenCalledTimes(1)
  })
  it('crouches smoothly and stands up again', () => { p.hold('crouch'); p.update(1 / 60); expect(cam.position.y).toBeGreaterThan(EYE - 0.15); run(p, 1); expect(cam.position.y).toBeCloseTo(CROUCH_EYE, 1); p.hold('crouch', false); run(p, 1); expect(cam.position.y).toBeCloseTo(EYE, 1) })
  it('runs out of breath and recovers', () => { p.hold('forward'); p.hold('sprint'); run(p, 12); expect(p.tired).toBe(true); expect(p.speed).toBeLessThan(RUN + 0.1); p.hold('sprint', false); p.hold('forward', false); run(p, 7); expect(p.tired).toBe(false); expect(p.stamina).toBe(1) })
  it('steps up a kerb but not a wall', () => {
    let q = make((_, y) => (y > 2 ? 0.15 : 0)).p; q.hold('forward'); run(q, 3); expect(q.pos[1]).toBeGreaterThan(3); expect(q.feet).toBeCloseTo(0.15)
    q = make((_, y) => (y > 2 ? 0.9 : 0)).p; q.hold('forward'); run(q, 3); expect(q.pos[1]).toBeLessThan(2.05)
  })
  it('never tunnels through a thin wall while sprinting, even at 15 frames per second', () => { const q = make(undefined, (w) => w.addSegment([-20, 6], [20, 6])).p; q.hold('forward'); q.hold('sprint'); for (let i = 0; i < 90; i++) q.update(1 / 15); expect(q.pos[1]).toBeLessThan(6) })
  it('can jump onto a bench and stays on top', () => { const q = make(undefined, (w) => w.addPolygon([[-2, 1.5], [2, 1.5], [2, 5], [-2, 5]], 0.47)).p; q.hold('forward'); run(q, 1.5); expect(q.pos[1]).toBeLessThan(1.5); q.hold('jump'); run(q, 1); expect(q.feet).toBeCloseTo(0.47); expect(q.pos[1]).toBeGreaterThan(1.5) })
})
describe('parkour', () => {
  const sprint = (q: Player) => { q.hold('forward'); q.hold('sprint'); run(q, 1.6) }
  it('slides from a sprint, keeps momentum, then slows to a crouch', () => { const { p, cam } = make(); sprint(p); const v = p.speed; p.hold('crouch'); run(p, 0.2); expect(p.gait).toBe('slide'); expect(p.speed).toBeGreaterThan(v); run(p, 0.2); expect(cam.position.y).toBeLessThan(1.15); run(p, 3); expect(p.gait).toBe('crouch') })
  it('does not slide from a walk', () => { const { p } = make(); p.hold('forward'); run(p, 1); p.hold('crouch'); run(p, 0.2); expect(p.sliding).toBe(false) })
  it('can jump out of a slide', () => { const { p } = make(); sprint(p); p.hold('crouch'); run(p, 0.3); p.hold('jump'); run(p, 0.15); expect(p.grounded).toBe(false); expect(p.speed).toBeGreaterThan(6) })
  it('vaults a hedge and lands behind it', () => { const { p } = make(undefined, (w) => w.addBarrier([[-9, 3], [9, 3]], 1.1)); p.hold('forward'); run(p, 2); expect(p.pos[1]).toBeLessThan(3); let top = 0; p.hold('jump'); run(p, 1, () => (top = Math.max(top, p.feet))); expect(top).toBeGreaterThan(1.1); expect(p.pos[1]).toBeGreaterThan(3.5); expect(p.feet).toBe(0) })
  it('never vaults into a wall or lands in a planted bed', () => {
    let q = make(undefined, (w) => { w.addBarrier([[-9, 3], [9, 3]], 1.1); w.addSegment([-9, 4], [9, 4]) }).p; q.hold('forward'); for (let i = 0; i < 6; i++) { q.hold('jump'); run(q, 0.7) } expect(q.pos[1]).toBeLessThan(3)
    q = make(undefined, (w) => w.addBarrier([[-9, 3], [9, 3], [9, 12], [-9, 12]], 0.8, true)).p; q.hold('forward'); for (let i = 0; i < 6; i++) { q.hold('jump'); run(q, 0.7) } expect(q.pos[1]).toBeLessThan(3)
  })
  it('never vaults into a gap too narrow to stand in', () => { const { p } = make(undefined, (w) => { w.addBarrier([[-9, 3], [9, 3]], 1.1); w.addBarrier([[-9, 3.8], [9, 3.8], [9, 12], [-9, 12]], 0.8, true) }); p.hold('forward'); for (let i = 0; i < 6; i++) { p.hold('jump'); run(p, 0.7) } expect(p.pos[1]).toBeLessThan(3) })
  it('never vaults into a closed pocket', () => { const { p } = make(undefined, (w) => { w.addBarrier([[-9, 3], [9, 3]], 1.1); w.addPolygon([[-0.6, 3.05], [0.6, 3.05], [0.6, 4.4], [-0.6, 4.4]]) }); p.hold('forward'); for (let i = 0; i < 6; i++) { p.hold('jump'); run(p, 0.7) } expect(p.pos[1]).toBeLessThan(3) })
  it('cannot move while frozen, but can look', () => { const { p } = make(); p.frozen = true; p.hold('forward'); run(p, 1); expect(p.speed).toBe(0) })
})
describe('settings', () => {
  it('swaps keys instead of assigning one key twice', () => { const k = bind(KEYS, 'jump', KEYS.crouch); expect(k.jump).toBe(KEYS.crouch); expect(k.crouch).toBe(KEYS.jump) })
  it('repairs broken stored values', () => { const s = cleanSettings({ sensitivity: 'x', volume: 9, keys: { forward: 3 } } as any); expect(s.sensitivity).toBeGreaterThan(0); expect(s.volume).toBeLessThanOrEqual(1); expect(s.keys.forward).toBe('KeyW') })
})
