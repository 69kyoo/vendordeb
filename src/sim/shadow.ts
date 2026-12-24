import * as THREE from 'three'
import { SUN } from './sky'
/**
 * The city's shadow map is large and only redrawn while walking, so a moving body cannot live in it.
 * The body gets a second, small shadow map (directional light 1, no light of its own) and every lit material
 * multiplies the sunlight (directional light 0) with both.
 */
export const BODY_LAYER = 1
let patched = false
export function patchShadows() {
  if (patched) return; patched = true
  const C = THREE.ShaderChunk as Record<string, string>, src = C.lights_fragment_begin, call = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]+;/
  const at = src.indexOf('directionalLight = directionalLights[ i ];'), m = src.match(call); if (at < 0 || !m) throw new Error('three.js changed its directional light shader')
  const own = m[0].replace(/\[ i \]/g, '[ 1 ]').replace(/directionalLightShadow\./g, 'directionalLightShadows[ 1 ].')
  let out = src.slice(0, at) + '#if UNROLLED_LOOP_INDEX != 1 || NUM_DIR_LIGHT_SHADOWS < 2\n' + src.slice(at)
  out = out.replace(call, `${m[0]}\n#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1\n${own}\n#endif\n#if defined( VD_SUN ) && UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= VD_SUN;\n#endif`)
  const end = out.indexOf('#pragma unroll_loop_end', at), brace = out.lastIndexOf('}', end); out = `${out.slice(0, brace)}#endif\n${out.slice(brace)}`; C.lights_fragment_begin = out
}
export function bodyLight() {
  const l = new THREE.DirectionalLight('#000000', 0), s = l.shadow; l.castShadow = true; s.mapSize.set(1024, 1024); s.bias = -0.0012; s.normalBias = 0.012; s.radius = 2
  const c = s.camera; c.left = c.bottom = -1.7; c.right = c.top = 1.7; c.near = 1; c.far = 30; c.updateProjectionMatrix(); c.layers.set(BODY_LAYER)
  return { light: l, follow(p: THREE.Vector3) { l.target.position.set(p.x, p.y + 0.6, p.z); l.position.copy(l.target.position).addScaledVector(SUN, 14); l.updateMatrixWorld(); l.target.updateMatrixWorld() } }
}
