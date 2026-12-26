import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { lampMap, REACH } from '../src/sim/lamplight'
import { Mirror } from '../src/sim/mirror'
import { Drip, Puffs, type Puff } from '../src/sim/puffs'
import { DUSK, overcast, SKIES } from '../src/sim/sky'
import { Storm } from '../src/sim/weather'

const puff = (o: Partial<Puff> = {}): Puff => ({ x: 0, y: 0, z: 0, vx: 0, vy: 1, vz: 0, size: 0.2, grow: 1, alpha: 0.5, life: 1, grey: 1, ...o })

describe('smoke and splashes', () => {
  it('keeps to its fixed size and lets the oldest make room', () => {
    const p = new Puffs(8), a = p.a; for (let i = 0; i < 20; i++) p.add(puff({ x: i }))
    expect(p.used).toBe(8); expect(p.a).toBe(a); expect([...Array(8).keys()].map((i) => p.a[i * 4]).sort((x, y) => x - y)).toEqual([12, 13, 14, 15, 16, 17, 18, 19])
  })
  it('rises, spreads, drifts with the wind and is gone at the end of its life', () => {
    const p = new Puffs(4); p.add(puff()); for (let i = 0; i < 25; i++) p.update(0.02, [2, 0])
    expect(p.a[0]).toBeGreaterThan(0.1); expect(p.a[1]).toBeGreaterThan(0.2); expect(p.a[3]).toBeGreaterThan(0.5); expect(p.b[1]).toBeGreaterThan(0)
    for (let i = 0; i < 30; i++) p.update(0.02, [2, 0]); expect(p.used).toBe(0); expect(p.b[1]).toBe(0)
  })
  it('leaves a splash where the drop fell', () => {
    const p = new Puffs(4); p.add(puff({ x: 3, grey: 2, life: 0.2 })); p.update(0.1, [5, 5]); expect(p.a[0]).toBe(3); expect(p.b[0]).toBeCloseTo(0.5)
  })
  it('makes the same number of pieces at any frame rate', () => {
    const count = (fps: number) => { const d = new Drip(); let n = 0; for (let i = 0; i < fps; i++) n += d.take(50, 1 / fps); return n }
    expect(Math.abs(count(30) - 50)).toBeLessThan(2); expect(Math.abs(count(144) - 50)).toBeLessThan(2)
  })
})

describe('light of the street lamps', () => {
  const B = { x0: -30, x1: 30, y0: -30, y1: 30 }, lamp = { x: 0, y: 0, h: 6, power: 1, down: true, heads: [] as [number, number, number][] }
  const at = (t: THREE.DataTexture, x: number, y: number) => { const o = ((Math.floor(y) - B.y0) * 60 + Math.floor(x) - B.x0) * 4, d = t.image.data as Uint8Array; return [d[o], d[o + 1], d[o + 2], d[o + 3]] }
  it('is strongest below the lamp and ends at its reach', () => {
    const t = lampMap([lamp], new Float32Array(), B); expect(at(t, 0, 0)[0]).toBeGreaterThan(at(t, 8, 0)[0]); expect(at(t, 8, 0)[0]).toBeGreaterThan(0); expect(at(t, REACH + 1, 0)[0]).toBe(0); expect((at(t, 3, 0)[3] / 255) * 12).toBeCloseTo(6, 0)
  })
  it('points from the ground to the lamp in the axes of the picture', () => {
    const t = lampMap([lamp], new Float32Array(), B), [, east, south] = at(t, 10, 10); expect(east).toBeLessThan(128); expect(south).toBeGreaterThan(128)
  })
  it('stops at walls', () => {
    const t = lampMap([lamp], new Float32Array([5, -10, 5, 10, 12]), B); expect(at(t, 9, 0)[0]).toBe(0); expect(at(t, -9, 0)[0]).toBeGreaterThan(0)
  })
})

describe('weather and hours', () => {
  it('leaves a dry sky alone and hides the sun and the stars behind rain', () => {
    expect(overcast(SKIES.golden, 0)).toBe(SKIES.golden); const r = overcast(SKIES.golden, 1), n = overcast(SKIES.night, 1); expect(r.sun).toBeLessThan(SKIES.golden.sun * 0.3); expect(r.sat).toBeLessThan(SKIES.golden.sat); expect(n.stars).toBe(0); expect(n.lamps).toBe(1)
  })
  it('keeps the blue hour of the menu free of the real night', () => {
    expect(DUSK.lamps).toBe(0); expect(DUSK.stars).toBe(0); expect(DUSK.contrast).toBe(0); expect(DUSK.rich).toBe(1); expect(SKIES.night.lamps).toBe(1); expect(SKIES.golden.lamps).toBe(0)
  })
})

describe('storm', () => {
  it('flashes, thunders after the light and falls dark again', () => {
    const heard: number[] = [], s = new Storm((d) => heard.push(d), () => 0.5); let top = 0; for (let i = 0; i < 60 * 40; i++) top = Math.max(top, s.update(1 / 60, true)); expect(heard.length).toBeGreaterThan(1); expect(heard.length).toBeLessThan(5); expect(heard[0]).toBeGreaterThan(0.4); expect(top).toBeGreaterThan(0.4); expect(top).toBeLessThanOrEqual(1)
    const q = new Storm(() => heard.push(-1), () => 0.5); for (let i = 0; i < 3000; i++) expect(q.update(1 / 60, false)).toBe(0); q.bolt(); expect(q.update(1 / 60, false)).toBeGreaterThan(0.2); for (let i = 0; i < 90; i++) q.update(1 / 60, false); expect(q.light).toBe(0)
  })
  it('clouds dim the sun without rain', () => { const c = overcast(SKIES.golden, 0, 1); expect(c.sun).toBeLessThan(2); expect(c.density).toBeCloseTo(SKIES.golden.density) })
})
describe('mirror', () => {
  it('draws every second picture, and all of them while the view turns or drives quickly', () => {
    const m = new Mirror(), c = new THREE.PerspectiveCamera(); c.updateMatrixWorld(); const due = (f: () => void) => Array.from({ length: 6 }, () => { f(); c.updateMatrixWorld(); return m.due(c) })
    expect(due(() => {})).toEqual([true, false, true, false, true, false]); expect(due(() => c.rotateY(0.05))).toEqual(Array(6).fill(true)); expect(due(() => (c.position.x += 0.5))).toEqual(Array(6).fill(true))
  })
})
