import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Horizon, openWalls } from '../src/sim/occlusion'
const H = (walls: number[][]) => new Horizon(new Float32Array(walls.flat()))
/** A wall 20 m north of the origin that looks south. */
const WALL = [-20, 20, 20, 20, 10]
describe('horizon', () => {
  it('hides what stands behind a wall, but not what rises above it or beside it', () => {
    const h = H([WALL]), behind = h.add(-3, 40, 3, 46, 8), tall = h.add(-3, 40, 3, 46, 30), beside = h.add(60, 40, 66, 46, 8), before = h.add(-3, 10, 3, 12, 8); h.see(0, 0, 1.7, 0)
    expect([behind, tall, beside, before].map((i) => h.hid[i])).toEqual([1, 0, 0, 0])
  })
  it('sees over the wall from above, and through its back', () => {
    const h = H([WALL]), b = h.add(-3, 40, 3, 46, 8); h.see(0, 0, 40, 0); expect(h.hid[b]).toBe(0); h.see(0, 0, 1.7, 0); expect(h.hid[b]).toBe(1); const c = h.add(-3, -10, 3, -5, 2); h.see(0, 30, 1.7, 0); expect(h.hid[c]).toBe(0)
  })
  it('keeps what stands in a recess of the wall itself', () => { const h = H([WALL]), b = h.add(-1, 21, 1, 23, 3); h.see(0, 0, 1.7, 0); expect(h.hid[b]).toBe(0) })
  it('leaves a gap open and closes it where two stretches meet', () => {
    const met = H([[-20, 20, 0, 20, 10], [0, 20, 20, 20, 10]]), a = met.add(-3, 40, 3, 46, 8); met.see(0, 0, 1.7, 0); expect(met.hid[a]).toBe(1); const gap = H([[-20, 20, -1, 20, 10], [1, 20, 20, 20, 10]]), b = gap.add(-3, 40, 3, 46, 8); gap.see(0, 0, 1.7, 0); expect(gap.hid[b]).toBe(0)
  })
  it('works across the direction where the angle starts anew', () => { const h = H([[-20, -20, -20, 20, 10]]), b = h.add(-46, -3, -40, 3, 8); h.see(0, 0, 1.7, 0); expect(h.hid[b]).toBe(1) })
  it('shows less in the mirror: seen from below the ground, the wall covers a tower that the eye still sees', () => { const h = H([WALL]), b = h.add(-3, 60, 3, 66, 26); h.see(0, 0, 1.7, 0); expect([h.hid[b], h.hidLow[b]]).toEqual([0, 1]) })
  it('lists the boxes from near to far', () => { const h = H([]), far = h.add(50, 0, 51, 1, 1), near = h.add(5, 0, 6, 1, 1); h.see(0, 0, 1, 0); expect([...h.order.subarray(0, 2)]).toEqual([near, far]) })
  it('was made from the present map', () => { const b = readFileSync('public/data/occluders.bin'), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); expect(f[0]).toBe(Math.fround(statSync('public/data/map.vdm').size)); expect(openWalls(f.buffer).length % 5).toBe(0) })
})
