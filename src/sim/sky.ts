import * as THREE from 'three'
import type { SkyName, TrainerState } from './trainer-types'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
/** Sun position is that of the Poly Haven sky (48 deg elevation) turned to azimuth 215 deg, i.e. a summer mid-afternoon. */
const EL = (48 * Math.PI) / 180, AZ = (215 * Math.PI) / 180
export const SUN = new THREE.Vector3(Math.cos(EL) * Math.sin(AZ), Math.sin(EL), -Math.cos(EL) * Math.cos(AZ))
const angle = () => Math.atan2(SUN.z, SUN.x)
/** The time of day is light, haze and exposure over the same photographed sky; only the first one is the sky as it was shot. */
export interface Sky { az: number; el: number; color: string; sun: number; env: number; exposure: number; fog: string; density: number; gain: number; sat: number; hc: string; haze: number; glow: number; /** Colour cast of the sky picture. */ tint: string; /** Evens out the contrast between clouds and clear sky. */ soft: number; /** Blue light from the sky after sunset. */ hemi: number; /** Church floodlights. */ flood: number; /** Fog that lies on the ground, per metre. */ mist: number
  /** Street lamps and lit rooms. */ lamps: number; stars: number
  /** The finished picture's own colours: casts of the shadows and of the lights (grey: none), contrast and richness. */ lo: string; hi: string; contrast: number; rich: number }
const PLAIN = { lamps: 0, stars: 0, lo: '#808080', hi: '#808080', contrast: 0, rich: 1 }
export const SKIES: Record<SkyName, Sky> = {
  // the default: one warm sun low over the roofs after a shower
  golden: { az: 228, el: 14, color: '#ffbe7d', sun: 10.5, env: 1.2, exposure: 0.9, fog: '#d8b793', density: 0.001, gain: 1.32, sat: 0.52, hc: '#f6c594', haze: 0.95, glow: 0.5, tint: '#fff0e0', soft: 0.06, hemi: 0, flood: 0, mist: 0.0075, lamps: 0, stars: 0, lo: '#757e8b', hi: '#8e8578', contrast: 0.09, rich: 1.03 },
  day: { az: 215, el: 48, color: '#fff0d8', sun: 3.7, env: 1.35, exposure: 0.95, fog: '#b9c9d8', density: 0.00125, gain: 1.5, sat: 0.86, hc: '#c3d2e0', haze: 0.6, glow: 0, tint: '#ffffff', soft: 0, hemi: 0, flood: 0, mist: 0.0006, lamps: 0, stars: 0, lo: '#7a8088', hi: '#86827a', contrast: 0.1, rich: 1.05 },
  morning: { az: 98, el: 22, color: '#ffdcae', sun: 3.5, env: 1, exposure: 0.95, fog: '#d3d0c6', density: 0.0019, gain: 1.25, sat: 0.72, hc: '#ead6bd', haze: 0.85, glow: 0, tint: '#ffffff', soft: 0, hemi: 0, flood: 0, mist: 0.006, lamps: 0, stars: 0, lo: '#7b8794', hi: '#8f867c', contrast: 0.06, rich: 0.96 },
  sunset: { az: 268, el: 9, color: '#ffa866', sun: 6, env: 1, exposure: 1.2, fog: '#c9a78c', density: 0.0016, gain: 0.75, sat: 0.7, hc: '#f0b98c', haze: 0.9, glow: 1.6, tint: '#ffffff', soft: 0, hemi: 0, flood: 0.25, mist: 0.006, lamps: 0.12, stars: 0, lo: '#787489', hi: '#96826f', contrast: 0.09, rich: 1.06 },
  // real night: the moon gives little, street lamps, windows and the floodlit church do the rest
  night: { az: 150, el: 44, color: '#9db8ff', sun: 0.28, env: 0.06, exposure: 1.3, fog: '#0a101f', density: 0.0024, gain: 0.3, sat: 0.1, hc: '#7f93c4', haze: 0.55, glow: 6.5, tint: '#3d5fa8', soft: 0.2, hemi: 0.13, flood: 0.85, mist: 0.004, lamps: 1, stars: 1, lo: '#6e7a96', hi: '#8f8474', contrast: 0.1, rich: 1.04 },
}
/** Blue hour: the church floodlit in amber under a deep blue, cloudy sky. */
const BLUE: Sky = { ...PLAIN, az: 150, el: 44, color: '#8fb0ff', sun: 0.35, env: 0.1, exposure: 1.3, fog: '#16264a', density: 0.0022, gain: 0.95, sat: 0.12, hc: '#8fb4ff', haze: 0.5, glow: 4.5, tint: '#4a78d2', soft: 0.32, hemi: 0.42, flood: 0.92, mist: 0.0025 }
/** The menu's hour: the floodlit church under a deep blue sky. The sun already stands where it does by day, so neither the clouds nor the shadows move when day breaks. */
export const DUSK: Sky = { ...BLUE, az: SKIES.golden.az, el: SKIES.golden.el, density: 0.003, exposure: 1.45, hemi: 0.6 }
const DAWN: Sky = { ...DUSK, color: '#ff9d57', sun: 3.4, env: 0.55, exposure: 1.1, fog: '#c99a83', density: 0.0024, gain: 0.95, sat: 0.55, hc: '#ffb98a', haze: 0.95, glow: 2.2, tint: '#ffd2b4', soft: 0.12, hemi: 0.18, flood: 0.6 }
const c0 = new THREE.Color(), c1 = new THREE.Color()
export function mixSky(a: Sky, b: Sky, k: number): Sky { const o = { ...a } as Record<string, number | string>, q = b as unknown as Record<string, number | string>; for (const n in o) { const v = o[n]; o[n] = typeof v === 'number' ? v + ((q[n] as number) - v) * k : `#${c0.set(v).lerp(c1.set(q[n] as string), k).getHexString()}` } return o as unknown as Sky }
/** Rain clouds over any hour: the sun goes, the sky turns grey and even, and the distance fades. */
export function overcast(k: Sky, r: number, clouds = 0): Sky {
  const c = Math.max(clouds, Math.min(1, r * 1.6)); if (c <= 0) return k; const grey = (h: string, by: number, dim: number) => { c0.set(h); const l = c0.r * 0.3 + c0.g * 0.6 + c0.b * 0.1; return `#${c0.lerp(c1.setRGB(l * 0.96, l, l * 1.05), by * c).multiplyScalar(1 - dim * c).getHexString()}` }
  return { ...k, sun: k.sun * (1 - 0.86 * c), env: k.env * (1 - 0.06 * c), sat: k.sat * (1 - 0.72 * c), gain: k.gain * (1 - 0.34 * c), soft: k.soft + (0.55 - k.soft) * 0.75 * c, haze: Math.max(k.haze, 0.95 * c), hc: grey(k.hc, 0.85, 0.12), tint: grey(k.tint, 0.6, 0), fog: grey(k.fog, 0.85, 0.22), density: k.density * (1 + 1.5 * r), mist: k.mist * (1 - 0.5 * c) + 0.002 * r, stars: k.stars * (1 - c), rich: k.rich * (1 - 0.1 * c) }
}
/** The hours the named skies stand for. */
export const HOUR: Record<SkyName, number> = { morning: 7.5, day: 14, golden: 17.5, sunset: 19, night: 23 }
// The sun goes down before the moon rises in its place, both without light at that moment, so neither the clouds nor the shadows ever jump. Directions only grow.
const LAST: Sky = { ...SKIES.sunset, az: 284, el: 6, sun: 0, env: 0.3, exposure: 1.25, gain: 0.5, sat: 0.4, fog: '#4d4a58', hc: '#b08a86', tint: '#8f9ac0', glow: 4, hemi: 0.2, flood: 0.7, lamps: 0.75, stars: 0.15 }
const COURSE: [number, Sky][] = [[-2.5, { ...SKIES.night, az: -55 }], [3.7, { ...SKIES.night, az: 40 }], [5.4, { ...LAST, az: 74 }], [HOUR.morning, SKIES.morning], [HOUR.day, SKIES.day], [HOUR.golden, SKIES.golden], [HOUR.sunset, SKIES.sunset], [20.2, LAST], [21.5, { ...SKIES.night, az: 305 }], [27.7, { ...SKIES.night, az: 400 }]]
/** The light at any hour of the day. */
export function skyAt(hour: number): Sky { const h = ((hour % 24) + 24) % 24, i = COURSE.findIndex(([t]) => t > h), [a, A] = COURSE[i - 1], [b, B] = COURSE[i]; return mixSky(A, B, (h - a) / (b - a)) }
/** The light the trainer asks for. */
export const skyOf = (s: Pick<TrainerState, 'sky' | 'clock'>) => (s.clock < 0 ? SKIES[s.sky] : skyAt(s.clock))
/** From the menu's blue hour (0) over a red dawn to the given day (1). */
export const daybreak = (day: Sky, k: number) => (k < 0.45 ? mixSky(DUSK, { ...DAWN, az: day.az, el: day.el }, k / 0.45) : mixSky({ ...DAWN, az: day.az, el: day.el }, day, (k - 0.45) / 0.55))
export function aimSun(az: number, el: number) { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; SUN.set(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)) }
const SHOT = Math.atan2(SUN.z, SUN.x)
/** Turns the photographed sun to where SUN is now. */
export function applySky(o: THREE.Mesh, k: Sky) { const u = (o.material as THREE.ShaderMaterial).uniforms; u.azimuth.value = SHOT - angle(); u.gain.value = k.gain; u.sat.value = k.sat; u.haze.value = k.haze; u.hc.value.set(k.hc); u.tint.value.set(k.tint); u.soft.value = k.soft; u.stars.value = k.stars }
const ROT = (0.5947 - 0.5) * Math.PI * 2 - Math.atan2(SUN.z, SUN.x)
const dome = (map: THREE.Texture, top: number, gain: number, haze: number, sat: number) => {
  map.wrapS = THREE.RepeatWrapping; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { azimuth: { value: 0 }, map: { value: map }, top: { value: top }, gain: { value: gain }, haze: { value: haze }, sat: { value: sat }, hc: { value: new THREE.Color('#c3d2e0') }, tint: { value: new THREE.Color('#ffffff') }, soft: { value: 0 }, stars: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader: `uniform sampler2D map;uniform float azimuth,top,gain,haze,sat,soft,stars;uniform vec3 hc,tint;varying vec3 d;void main(){vec3 n=normalize(d);float u=(atan(n.z,n.x)+azimuth+${ROT.toFixed(5)})/6.2831853+.5;float r=.5-asin(clamp(n.y,-1.,1.))/3.14159265;vec3 c=texture2D(map,vec2(u,1.-min(r/top,.999))).rgb;float clear=1.-smoothstep(.3,.62,dot(c,vec3(.3,.5,.2)));c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,sat);c=mix(c,vec3(.3),soft)*gain;c=mix(c,hc*gain,haze*exp(-max(n.y,0.)*9.))*tint;if(stars>0.&&n.y>.04){vec3 q=n*210.,i=floor(q);float h=fract(sin(dot(i,vec3(127.1,311.7,74.7)))*43758.5453);if(h>.9955){float b=fract(h*7919.);c+=mix(vec3(1.,.86,.7),vec3(.75,.86,1.),b)*(.12+.9*b*b*b)*smoothstep(.42,.1,length(fract(q)-.5))*clear*smoothstep(.04,.3,n.y)*stars;}}gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })
  const o = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; return o
}
export async function createSky(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  aimSun(SKIES.golden.az, SKIES.golden.el) // an earlier game may have left it at night
  const [ldr, hdr] = await Promise.all([new THREE.TextureLoader(manager).loadAsync('env/sky.jpg'), new HDRLoader(manager).loadAsync('env/env_1k.hdr')])
  ldr.colorSpace = THREE.SRGBColorSpace
  const sky = dome(ldr, 1690 / 3072, 1.5, 0.6, 0.86); scene.add(sky)
  const tmp = new THREE.Scene(); tmp.add(dome(hdr, 1, 1, 0, 0.55))
  // a ground-coloured lower half gives believable bounce light
  const g = new THREE.Mesh(new THREE.CircleGeometry(2400, 32), new THREE.MeshBasicMaterial({ color: '#8d8674' })); g.rotation.x = -Math.PI / 2; g.position.y = -60; tmp.add(g)
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(tmp, 0, 1, 5000); scene.environment = rt.texture; p.dispose(); hdr.dispose()
  return { sky, dispose: () => { rt.dispose(); ldr.dispose() } }
}
