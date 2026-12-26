import * as THREE from 'three'
import { shared } from './materials'
/** Everything that shows up in the wet ground: the sky, houses, trees, people and the car, but no small pieces and not the ground itself. */
export const MIRROR_LAYER = 3
/** The camera's mirror image below a level plane at height `h`. Sideways it is the same camera, so the picture comes out flipped as in a real mirror. */
export function below(c: THREE.PerspectiveCamera, h: number, out: THREE.PerspectiveCamera) {
  const e = c.matrixWorld.elements, at = new THREE.Vector3(e[12], 2 * h - e[13], e[14]), f = new THREE.Vector3(-e[8], e[9], -e[10]), up = new THREE.Vector3(e[4], -e[5], e[6])
  // a mirrored camera has no rotation of its own; turning its up vector over instead keeps triangles facing the right way
  out.position.copy(at); out.up.copy(up); out.lookAt(at.clone().add(f)); out.near = c.near; out.updateMatrixWorld(); out.projectionMatrix.copy(c.projectionMatrix); const p = out.projectionMatrix.elements; p[8] *= -1; p[12] *= -1; out.projectionMatrixInverse.copy(out.projectionMatrix).invert(); return out
}
/** Moves the near plane onto the ground, so that nothing below it is drawn (Lengyel's oblique clipping). */
export function clipBelow(c: THREE.PerspectiveCamera, h: number) {
  const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -h).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), e = c.projectionMatrix.elements
  v.multiplyScalar(2 / v.dot(new THREE.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]))); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
}
/** Draws the city once more from under the road, small and simplified. Its mip levels are the blur that rough ground needs. */
export class Mirror {
  readonly camera = new THREE.PerspectiveCamera(); private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); private none = new THREE.DataTexture(new Uint8Array(4), 1, 1); private h = NaN
  private half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); private far = new THREE.Vector3()
  constructor() { this.none.needsUpdate = true; shared.mirrorT.value = this.none; this.camera.layers.set(MIRROR_LAYER); this.camera.matrixAutoUpdate = true }
  setSize(w: number, h: number) { this.rt.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h))) }
  /** Whether any ground worth a reflection is in the picture. */
  seen(c: THREE.PerspectiveCamera, ground: number) {
    if (shared.wet.value <= 0.05 || c.position.y - ground > 28) return false; this.far.set(0, -1, 0.5).unproject(c).sub(c.position).normalize(); return this.far.y < -0.012
  }
  /** `h`: height of the ground the viewer or the car stands on. It glides over kerbs. */
  aim(c: THREE.PerspectiveCamera, h: number, dt: number) {
    this.h = Number.isNaN(this.h) || Math.abs(h - this.h) > 1 ? h : this.h + (h - this.h) * (1 - Math.exp(-9 * dt)); c.updateMatrixWorld(); below(c, this.h, this.camera); shared.mirrorM.value.copy(this.half).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse); clipBelow(this.camera, Math.max(this.h, 0) + 0.035) /* above the paving, whose slabs would cover the picture from below */
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene) {
    const was = r.getRenderTarget(), need = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; shared.mirrorT.value = this.none; const k = shared.mirrorK.value; shared.mirrorK.value = 0
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.camera); r.setRenderTarget(was); r.shadowMap.needsUpdate = need; shared.mirrorT.value = this.rt.texture; shared.mirrorK.value = k
  }
  private skipped = true; private at = new THREE.Vector3(1e9, 0, 0); private way = new THREE.Vector3(); private now = new THREE.Vector3()
  /** Whether the reflection has to be drawn again. Every second picture is enough, because the ground looks it up by place; quick turns and drives need them all. */
  due(c: THREE.PerspectiveCamera) {
    c.getWorldDirection(this.now); if (!this.skipped && this.at.distanceToSquared(c.position) < 0.16 && this.now.dot(this.way) > 0.99985) { this.skipped = true; return false }
    this.skipped = false; this.at.copy(c.position); this.way.copy(this.now); return true
  }
  get level() { return this.h }
  off() { shared.mirrorK.value = 0; this.skipped = true }
  dispose() { this.off(); shared.mirrorT.value = this.none; this.rt.dispose() }
}
