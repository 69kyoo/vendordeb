import * as THREE from 'three'
import { SUN } from './sky'
/** Distance of the shadow's camera. A low sun needs a deep box: a tower's shadow is four times as long as the tower. */
export const SUN_AT = 420, SUN_DEPTH = 800
/** How many pieces a new shadow map is drawn in, one per frame. */
export const TILES = 4
/**
 * The large shadow of the city. When the walker has gone far enough, the next map is drawn beside the one in use, a piece per frame,
 * and both change places when it is finished. A single frame never has to draw the whole city twice.
 */
export class SunShadow {
  private spare = new THREE.DirectionalLight(); private job = -1; private part = new THREE.Frustum(); private view = new THREE.Matrix4(); private crop = new THREE.Matrix4()
  constructor(private sun: THREE.DirectionalLight, renderer: THREE.WebGLRenderer, scene: THREE.Scene, /** Called before the city is drawn into a shadow, with the piece it covers. */ private cast: (part?: THREE.Frustum) => void) {
    const s = this.spare.shadow, map = renderer.shadowMap as unknown as { render(l: THREE.Light[], s: THREE.Object3D, c: THREE.Camera): void }, draw = map.render.bind(map); s.autoUpdate = false
    s.getFrustum = () => this.part
    map.render = (l, o, c) => {
      if (o !== scene || !renderer.shadowMap.needsUpdate) return draw(l, o, c)
      if (this.job < 0 || !this.sun.shadow.map) { if (this.sun.shadow.needsUpdate) this.cast(); draw(l, o, c); return }
      this.piece(); s.needsUpdate = true; this.cast(this.part); draw([...l, this.spare], o, c); if (++this.job >= TILES * TILES) this.swap()
    }
  }
  /** Draws everything again with the next frame. */
  now(x: number, z: number) { this.job = -1; this.aim(this.sun, x, z); this.sun.shadow.needsUpdate = true }
  /** Starts the next map in the background. */
  soon(x: number, z: number) {
    const a = this.sun.shadow, b = this.spare.shadow; b.mapSize.copy(a.mapSize); b.camera.copy(a.camera); b.camera.layers.mask = a.camera.layers.mask
    this.aim(this.spare, x, z); this.job = 0
  }
  get busy() { return this.job >= 0 }
  /** Moves in whole texels, so that edges of shadows do not crawl. */
  private aim(l: THREE.DirectionalLight, x: number, z: number) {
    const c = this.sun.shadow.camera, t = (c.right - c.left) / this.sun.shadow.mapSize.x, r = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), u = new THREE.Vector3().crossVectors(SUN, r), p = new THREE.Vector3(x, 0, z), a = p.dot(r), b = p.dot(u)
    l.target.position.copy(p).addScaledVector(r, Math.round(a / t) * t - a).addScaledVector(u, Math.round(b / t) * t - b); l.position.copy(l.target.position).addScaledVector(SUN, SUN_AT); l.updateMatrixWorld(); l.target.updateMatrixWorld()
  }
  private piece() {
    const s = this.spare.shadow, c = s.camera, n = TILES, i = this.job % n, j = Math.floor(this.job / n), w = s.mapSize.x / n; if (s.map) { s.map.scissorTest = true; s.map.scissor.set(i * w, j * w, w, w) } // the very first piece creates the map and clears all of it
    c.position.setFromMatrixPosition(this.spare.matrixWorld); c.lookAt(this.spare.target.position); c.updateMatrixWorld(); this.view.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    this.crop.set(n, 0, 0, n - 1 - 2 * i, 0, n, 0, n - 1 - 2 * j, 0, 0, 1, 0, 0, 0, 0, 1); this.part.setFromProjectionMatrix(this.crop.multiply(this.view))
  }
  private swap() {
    const a = this.sun.shadow, b = this.spare.shadow; b.map!.scissorTest = false; [a.map, b.map] = [b.map, a.map]; a.matrix.copy(b.matrix); this.sun.position.copy(this.spare.position); this.sun.target.position.copy(this.spare.target.position); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld(); this.job = -1
  }
  /** After a change of quality both maps have another size. */
  resize() { this.job = -1; for (const s of [this.sun.shadow, this.spare.shadow]) { s.map?.dispose(); s.map = null as never } }
  dispose() { this.spare.shadow.map?.dispose() }
}
