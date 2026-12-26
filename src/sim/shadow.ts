import * as THREE from 'three'
import { SUN } from './sky'
/**
 * The city's shadow map is large and only redrawn while walking, so a moving body cannot live in it.
 * The body gets a second, small shadow map (directional light 1, no light of its own) and every lit material
 * multiplies the sunlight (directional light 0) with both.
 */
export const BODY_LAYER = 1
/**
 * Sun shadow with a penumbra that grows with the distance of the blocker. The radius carries two numbers: texels per metre before the
 * point, and the phase of the sampling pattern after it, which changes every frame for the temporal picture to average.
 * The bias is always 20 cm, which gives the scale of the depth.
 */
const SOFT = /* glsl */ `
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS > 0
float vdSun(sampler2DShadow m,vec2 size,float strength,float bias,float rad,vec4 c){
 c.xyz/=c.w;c.z+=bias;if(any(lessThan(c.xyz,vec3(0.)))||any(greaterThan(c.xyz,vec3(1.))))return 1.;
 float ppm=floor(rad),metre=-bias*5.,phi=(interleavedGradientNoise(gl_FragCoord.xy)+fract(rad))*6.2831853,cs=cos(phi),sn=sin(phi);vec2 k=ppm/size,a=vec2(cs,sn),b=vec2(-sn,cs);
 float near=texture(m,vec3(c.xy+a*k*.3,c.z-metre*7.))+texture(m,vec3(c.xy-a*k*.3,c.z-metre*7.)),far=texture(m,vec3(c.xy+b*k*.9,c.z-metre*32.))+texture(m,vec3(c.xy-b*k*.9,c.z-metre*32.));
 vec2 r=k*max(1.3/ppm,.045+(2.-near)*.09+(2.-far)*.3);float s=0.;for(int i=0;i<6;i++)s+=texture(m,vec3(c.xy+vogelDiskSample(i,6,phi)*r,c.z));
 return mix(1.,s/6.,strength);}
#endif`
let patched = false
export function patchShadows() {
  if (patched || THREE.ShaderChunk.shadowmap_pars_fragment.includes('vdSun')) return; patched = true
  const C = THREE.ShaderChunk as Record<string, string>, src = C.lights_fragment_begin, call = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]+;/
  const at = src.indexOf('directionalLight = directionalLights[ i ];'), m = src.match(call); if (at < 0 || !m) throw new Error('three.js changed its directional light shader')
  const own = m[0].replace(/\[ i \]/g, '[ 1 ]').replace(/directionalLightShadow\./g, 'directionalLightShadows[ 1 ].')
  let out = src.slice(0, at) + '#if UNROLLED_LOOP_INDEX != 1 || NUM_DIR_LIGHT_SHADOWS < 2\n' + src.slice(at)
  out = out.replace(call, `${m[0]}\n#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1\n${own}\n#endif\n#if defined( VD_SUN ) && UNROLLED_LOOP_INDEX == 0\ndirectLight.color *= VD_SUN;\n#endif`)
  // the sun is a disc: the further away the thing that throws the shadow, the wider its soft edge
  out = out.replace(m[0], `#if UNROLLED_LOOP_INDEX == 0\n${m[0].replace('getShadow(', 'vdSun(')}\n#else\n${m[0]}\n#endif`)
  C.shadowmap_pars_fragment += SOFT
  const end = out.indexOf('#pragma unroll_loop_end', at), brace = out.lastIndexOf('}', end); out = `${out.slice(0, brace)}#endif\n${out.slice(brace)}`; C.lights_fragment_begin = out
}
export function bodyLight() {
  const l = new THREE.DirectionalLight('#000000', 0), s = l.shadow; l.castShadow = true; s.mapSize.set(1024, 1024); s.bias = -0.0012; s.normalBias = 0.012; s.radius = 2
  const c = s.camera; c.left = c.bottom = -1.7; c.right = c.top = 1.7; c.near = 1; c.far = 30; c.updateProjectionMatrix(); c.layers.set(BODY_LAYER)
  return { light: l, /** Half the width of what it covers: a walker, or a car. */ size(h: number) { if (c.top === h) return; c.left = c.bottom = -h; c.right = c.top = h; c.updateProjectionMatrix() }, follow(p: THREE.Vector3) { l.target.position.set(p.x, p.y + 0.6, p.z); l.position.copy(l.target.position).addScaledVector(SUN, 14); l.updateMatrixWorld(); l.target.updateMatrixWorld() } }
}
