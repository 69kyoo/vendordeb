import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { jitter, Pace, patchTone, reprojection, shift } from '../src/sim/temporal'
const eye = (x: number, y: number, z: number, yaw = 0) => { const c = new THREE.PerspectiveCamera(66, 16 / 9, 0.08, 4000); c.position.set(x, y, z); c.rotation.y = yaw; c.updateMatrixWorld(); c.updateProjectionMatrix(); return c }
const clip = (c: THREE.Camera) => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)

describe('temporal picture', () => {
  it('spreads the sample points over the whole pixel', () => { const p = Array.from({ length: 18 }, (_, i) => jitter(i)); for (const k of [0, 1] as const) { expect(Math.abs(p.reduce((s, q) => s + q[k], 0) / 18)).toBeLessThan(0.06); expect(Math.min(...p.map((q) => q[k]))).toBeLessThan(-0.4); expect(Math.max(...p.map((q) => q[k]))).toBeGreaterThan(0.4) } expect(new Set(p.map(String)).size).toBe(18) })
  it('moves the picture by exactly that part of a pixel', () => { const c = eye(3, 1.7, 5), v = new THREE.Vector3(1, 2, -40), a = v.clone().project(c); shift(c, 0.25, -0.4, 640, 360); const b = v.clone().project(c); expect((b.x - a.x) * 320).toBeCloseTo(0.25, 5); expect((b.y - a.y) * 180).toBeCloseTo(-0.4, 5); expect(b.z).toBeCloseTo(a.z, 8) })
  it('finds a wall again where it was in the last frame', () => { const last = eye(300, 1.7, -250, 0.3), now = eye(300.1, 1.72, -250.06, 0.33), m = reprojection(now, clip(last)); for (const d of [2, 30, 400]) { const w = new THREE.Vector3(0.2 * d, 0.1 * d, -d).applyMatrix4(now.matrixWorld), is = w.clone().project(now).applyMatrix4(m), was = w.clone().project(last); expect(is.x).toBeCloseTo(was.x, 4); expect(is.y).toBeCloseTo(was.y, 4) } })
  it('has its tone curve in every shader', () => { patchTone(); patchTone(); expect(THREE.ShaderChunk.tonemapping_pars_fragment.match(/vec3 CustomToneMapping/g)).toHaveLength(1); expect(THREE.ShaderChunk.tonemapping_pars_fragment).toContain('AgXToneMapping( color * 1.2 )') })
})

describe('pace', () => {
  const run = (p: Pace, fps: (s: number) => number, n: number) => { for (let i = 0; i < n; i++) p.tell(fps(p.scale)) }
  it('draws fewer pixels until the game keeps up', () => { const p = new Pace(); run(p, (s) => 50 / s ** 1.6, 12); expect(p.scale).toBeLessThan(1); expect(50 / p.scale ** 1.6).toBeGreaterThan(54) })
  it('keeps the sharp picture when fewer pixels do not help', () => { const p = new Pace(); run(p, () => 50, 30); expect(p.scale).toBe(1) })
  it('comes back when there is time again and never goes below its floor', () => { const p = new Pace(); run(p, (s) => 20 / s ** 1.6, 40); expect(p.scale).toBeGreaterThanOrEqual(0.72); run(p, () => 60, 400); expect(p.scale).toBe(1) })
})
