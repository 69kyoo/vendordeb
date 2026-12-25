import * as THREE from 'three'
import type { SkyName } from './trainer-types'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
/** Sun position is that of the Poly Haven sky (48 deg elevation) turned to azimuth 215 deg, i.e. a summer mid-afternoon. */
const EL = (48 * Math.PI) / 180, AZ = (215 * Math.PI) / 180
export const SUN = new THREE.Vector3(Math.cos(EL) * Math.sin(AZ), Math.sin(EL), -Math.cos(EL) * Math.cos(AZ))
const angle = () => Math.atan2(SUN.z, SUN.x)
/** The time of day is light, haze and exposure over the same photographed sky; only the first one is the sky as it was shot. */
export interface Sky { az: number; el: number; color: string; sun: number; env: number; exposure: number; fog: string; density: number; gain: number; sat: number; hc: string; haze: number; glow: number; /** Colour cast of the sky picture. */ tint: string; /** Evens out the contrast between clouds and clear sky. */ soft: number; /** Blue light from the sky after sunset. */ hemi: number; /** Church floodlights. */ flood: number }
export const SKIES: Record<SkyName, Sky> = {
  day: { az: 215, el: 48, color: '#fff0d8', sun: 3.7, env: 1.35, exposure: 0.95, fog: '#b9c9d8', density: 0.00125, gain: 1.5, sat: 0.86, hc: '#c3d2e0', haze: 0.6, glow: 0, tint: '#ffffff', soft: 0, hemi: 0, flood: 0 },
  morning: { az: 98, el: 22, color: '#ffdcae', sun: 3.5, env: 1, exposure: 0.95, fog: '#d3d0c6', density: 0.0019, gain: 1.25, sat: 0.72, hc: '#ead6bd', haze: 0.85, glow: 0, tint: '#ffffff', soft: 0, hemi: 0, flood: 0 },
  sunset: { az: 268, el: 9, color: '#ffa866', sun: 6, env: 1, exposure: 1.2, fog: '#c9a78c', density: 0.0016, gain: 0.75, sat: 0.7, hc: '#f0b98c', haze: 0.9, glow: 1.6, tint: '#ffffff', soft: 0, hemi: 0, flood: 0.25 },
  // blue hour: the church floodlit in amber under a deep blue, cloudy sky
  night: { az: 150, el: 44, color: '#8fb0ff', sun: 0.35, env: 0.1, exposure: 1.3, fog: '#16264a', density: 0.0022, gain: 0.95, sat: 0.12, hc: '#8fb4ff', haze: 0.5, glow: 4.5, tint: '#4a78d2', soft: 0.32, hemi: 0.42, flood: 0.92 },
}
export function aimSun(az: number, el: number) { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; SUN.set(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)) }
const SHOT = Math.atan2(SUN.z, SUN.x)
/** Turns the photographed sun to where SUN is now. */
export function applySky(o: THREE.Mesh, k: Sky) { const u = (o.material as THREE.ShaderMaterial).uniforms; u.azimuth.value = SHOT - angle(); u.gain.value = k.gain; u.sat.value = k.sat; u.haze.value = k.haze; u.hc.value.set(k.hc); u.tint.value.set(k.tint); u.soft.value = k.soft }
const ROT = (0.5947 - 0.5) * Math.PI * 2 - Math.atan2(SUN.z, SUN.x)
const dome = (map: THREE.Texture, top: number, gain: number, haze: number, sat: number) => {
  map.wrapS = THREE.RepeatWrapping; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { azimuth: { value: 0 }, map: { value: map }, top: { value: top }, gain: { value: gain }, haze: { value: haze }, sat: { value: sat }, hc: { value: new THREE.Color('#c3d2e0') }, tint: { value: new THREE.Color('#ffffff') }, soft: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader: `uniform sampler2D map;uniform float azimuth,top,gain,haze,sat,soft;uniform vec3 hc,tint;varying vec3 d;void main(){vec3 n=normalize(d);float u=(atan(n.z,n.x)+azimuth+${ROT.toFixed(5)})/6.2831853+.5;float r=.5-asin(clamp(n.y,-1.,1.))/3.14159265;vec3 c=texture2D(map,vec2(u,1.-min(r/top,.999))).rgb;c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,sat);c=mix(c,vec3(.3),soft)*gain;c=mix(c,hc*gain,haze*exp(-max(n.y,0.)*9.))*tint;gl_FragColor=vec4(c,1.);}`,
  })
  const o = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o
}
export async function createSky(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  aimSun(SKIES.day.az, SKIES.day.el) // an earlier game may have left it at night
  const [ldr, hdr] = await Promise.all([new THREE.TextureLoader(manager).loadAsync('env/sky.jpg'), new HDRLoader(manager).loadAsync('env/env_1k.hdr')])
  ldr.colorSpace = THREE.SRGBColorSpace
  const sky = dome(ldr, 1690 / 3072, 1.5, 0.6, 0.86); scene.add(sky)
  const tmp = new THREE.Scene(); tmp.add(dome(hdr, 1, 1, 0, 0.55))
  // a ground-coloured lower half gives believable bounce light
  const g = new THREE.Mesh(new THREE.CircleGeometry(2400, 32), new THREE.MeshBasicMaterial({ color: '#8d8674' })); g.rotation.x = -Math.PI / 2; g.position.y = -60; tmp.add(g)
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(tmp, 0, 1, 5000); scene.environment = rt.texture; p.dispose(); hdr.dispose()
  return { sky, dispose: () => { rt.dispose(); ldr.dispose() } }
}
