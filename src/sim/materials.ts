import * as THREE from 'three'
export interface FxOptions { macro?: number; square?: boolean; grooves?: boolean; photo?: boolean; grass?: boolean }
export const shared = { time: { value: 0 } }
const NOISE = /* glsl */ `
float vdHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vdNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vdHash(i),vdHash(i+vec2(1,0)),f.x),mix(vdHash(i+vec2(0,1)),vdHash(i+vec2(1,1)),f.x),f.y);}
float vdFbm(vec2 p){return vdNoise(p)*.55+vdNoise(p*2.7+3.1)*.3+vdNoise(p*7.3+9.7)*.15;}`
/** Adds world-space variation (stains, paving bands, rustication grooves) to a standard material. */
export function fx(m: THREE.MeshStandardMaterial, o: FxOptions) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vdW;varying vec3 vdO;varying vec3 vdNw;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvdO=position;vdW=(modelMatrix*vec4(position,1.)).xyz;vdNw=normal;')
    let col = ''
    if (o.macro) col += `float mv=vdFbm(vdW.xz*.09+vdW.y*.11);float ms=vdFbm(vdW.xz*.7+vdW.y*.6);diffuseColor.rgb*=1.+(mv-.5)*${(o.macro * 1.3).toFixed(3)}+(ms-.5)*${(o.macro * 0.7).toFixed(3)};`
    // Kossuth tér: east-west bands, ~2.3 m period, measured on the rectified tower photograph
    if (o.square) col += `{vec2 q=vdW.xz;float t=(q.y-q.x*.087)/2.3;float b=smoothstep(.0,.02,abs(fract(t)-.5)-.29);vec3 warm=vec3(1.16,1.1,1.),cool=vec3(.82,.84,.87);diffuseColor.rgb*=mix(cool,warm,b);float w=vdFbm(q*.23);diffuseColor.rgb*=.9+.24*w;}`
    if (o.grass) col += `{float g=vdFbm(vdW.xz*.35);float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.92,.2)*l*.72,.84)*mix(.62,1.1,g);}`
    if (o.photo) col += `float phL=dot(diffuseColor.rgb,vec3(.3,.6,.1));`
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;varying vec3 vdO;varying vec3 vdNw;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${col}`)
    // rusticated ground floor: horizontal joints every 0.61 m between plinth and string course
    if (o.grooves) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(vdO.y>1.36&&vdO.y<7.4&&abs(vdNw.y)<.3){float f=fract((vdO.y-1.35)/.61);float d=min(f,1.-f)*.61;float k=1.-smoothstep(.012,.034,d);float aa=clamp(.02/max(fwidth(vdO.y),.0001),0.,1.);
      normal=normalize(normal+(viewMatrix*vec4(0.,f<.5?-1.:1.,0.,0.)).xyz*k*.75*aa);diffuseColor.rgb*=1.-.42*k*aa;}`)
    if (o.photo) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.28,.92,smoothstep(.02,.16,phL));`)
  }
  m.customProgramCacheKey = () => JSON.stringify(o)
  return m
}
export class Materials {
  private tl: THREE.TextureLoader; private aniso: number
  readonly all: Record<string, THREE.Material> = {}
  constructor(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer) { this.tl = new THREE.TextureLoader(manager); this.aniso = Math.min(12, renderer.capabilities.getMaxAnisotropy()) }
  tex(url: string, srgb: boolean, size = 1, wrap = true) {
    const t = this.tl.load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.aniso
    if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / size, 1 / size); return t
  }
  /** PBR set from public/textures; geometry uv is in metres, `size` is the real width of one tile. */
  pbr(key: string, set: string, size: number, p: THREE.MeshStandardMaterialParameters = {}, o: FxOptions = { macro: 0.25 }) {
    const b = `textures/${set}`, arm = this.tex(`${b}_arm.jpg`, false, size)
    const m = new THREE.MeshStandardMaterial({ map: this.tex(`${b}_diff.jpg`, true, size), normalMap: this.tex(`${b}_nor.jpg`, false, size), roughnessMap: arm, vertexColors: true, ...p })
    this.all[key] = fx(m, o); return m
  }
  tile(key: string, name: string) {
    const b = `facades/${name}`
    const m = new THREE.MeshStandardMaterial({ map: this.tex(`${b}_diff.jpg`, true), normalMap: this.tex(`${b}_nor.jpg`, false), roughnessMap: this.tex(`${b}_arm.jpg`, false), vertexColors: true, normalScale: new THREE.Vector2(1.2, 1.2) })
    this.all[key] = fx(m, { macro: 0.16 }); return m
  }
  photo(name: string) {
    const m = new THREE.MeshStandardMaterial({ map: this.tex(`facades/${name}.jpg`, true), vertexColors: true, roughness: 0.9 })
    this.all[`f:${name}`] = fx(m, { photo: true }); return m
  }
  plain(key: string, color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}, o?: FxOptions) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, ...extra }); this.all[key] = o ? fx(m, o) : m; return m
  }
}
/** Grooved rail with its bedding across a 0.4 m strip. One mip-mapped texture instead of hair-thin polygons, so it stays calm in the distance. */
function railMaterial() {
  const mk = (stops: [number, string][], base: string, srgb: boolean) => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 4, 128); for (const [y, col] of stops) { g.fillStyle = col; const [a, b] = [Math.floor(y / 1000), y % 1000]; g.fillRect(0, a, 4, b) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1 / 0.4); t.anisotropy = 12; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
  // y*1000 + height, in 1/128 of 0.4 m: bedding | rail head (75 mm) | groove (45 mm) | lip | bedding
  const map = mk([[40024, '#8f8d8a'], [64015, '#1d1b19'], [79005, '#7a7571'], [38002, '#2a2724'], [84002, '#2a2724']], '#6d655c', true), mr = mk([[40024, 'rgb(0,80,235)'], [64015, 'rgb(0,250,0)'], [79005, 'rgb(0,140,190)']], 'rgb(0,235,0)', false)
  return new THREE.MeshStandardMaterial({ map, roughnessMap: mr, metalnessMap: mr, metalness: 1, roughness: 1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
}
export function createMaterials(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer) {
  const M = new Materials(manager, renderer), v2 = (x: number) => new THREE.Vector2(x, x)
  // ground
  M.pbr('square', 'concrete_pavement_02', 2.4, { color: '#d9d2c4', normalScale: v2(1.1) }, { macro: 0.18, square: true })
  M.pbr('platform', 'concrete_pavement_02', 1.6, { color: '#b9cfd8' }, { macro: 0.2 })
  M.pbr('tram', 'concrete_pavers_02', 1.5, { color: '#dfe9e6' }, { macro: 0.3 })
  M.pbr('foot', 'concrete_pavers_02', 1.6, { color: '#e2ddd6' }, { macro: 0.35 })
  M.pbr('walk', 'concrete_pavement_02', 1.8, { color: '#bdb9b2' }, { macro: 0.35 })
  M.pbr('road', 'asphalt_02', 4, { color: '#c4c4c6' }, { macro: 0.4 })
  M.pbr('lane', 'asphalt_02', 3.4, { color: '#dcdad6' }, { macro: 0.5 })
  M.pbr('yard', 'asphalt_02', 3.1, { color: '#e8e4dc' }, { macro: 0.6 })
  M.pbr('cycle', 'worn_asphalt', 2, { color: '#ffb0a0' }, { macro: 0.3 })
  M.pbr('grass', 'leafy_grass', 2.6, { color: '#dfe6cf', normalScale: v2(1.4) }, { macro: 0.3, grass: true })
  M.pbr('stone', 'granite_tile', 3, { color: '#ffffff' }, { macro: 0.3 })
  M.pbr('curb', 'white_plaster_02', 2, { color: '#cfccc6' }, { macro: 0.3 })
  M.plain('paint', '#dcdcd6', 0.75, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, { macro: 0.5 })
  M.plain('steel', '#9a9b9c', 0.32, 0.9)
  M.all.rail = railMaterial()
  // buildings
  for (const t of ['classic', 'gArch', 'gShop', 'block', 'house', 'plain']) M.tile(t, t)
  for (const f of ['arcade', 'peach', 'cream', 'yellow', 'grey', 'green', 'brown', 'piac18w', 'piac18n', 'piac20c', 'piac20w', 'bank', 'subE', 'subN', 'pink', 's2n', 's1e', 's1c', 'patika', 'hatvan', 'kalvin17e', 'kalvin17s', 'white', 'bika', 'kistemplom']) M.photo(f)
  M.pbr('render', 'painted_plaster_wall', 3, { color: '#ffffff' }, { macro: 0.25 })
  M.pbr('roof0', 'clay_roof_tiles_02', 2.6, { color: '#9d8a80', normalScale: v2(1.3), side: THREE.DoubleSide }, { macro: 0.5 })
  M.pbr('roof1', 'grey_roof_tiles_02', 2.4, { color: '#9a8d86', side: THREE.DoubleSide }, { macro: 0.5 })
  M.pbr('roof2', 'white_plaster_02', 4, { color: '#8f8c88' }, { macro: 0.6 })
  M.pbr('brick', 'grey_plaster_03', 2, { color: '#a5705c' }, { macro: 0.4 })
  // church
  M.pbr('chWall', 'painted_plaster_wall', 3.4, { color: '#ffe190' }, { macro: 0.14, grooves: true })
  M.pbr('chTrim', 'painted_plaster_wall', 2.4, { color: '#ffeaaa' }, { macro: 0.12 })
  M.pbr('chWhite', 'painted_plaster_wall', 2, { color: '#fffaf0' }, { macro: 0.12 })
  M.pbr('chStone', 'grey_plaster_03', 2.4, { color: '#cfc9bd' }, { macro: 0.5 })
  M.plain('chRoof', '#7f9089', 0.5, 0.35, {}, { macro: 0.35 })
  M.plain('copper', '#3b2f2a', 0.42, 0.55, {}, { macro: 0.4 })
  M.plain('verdigris', '#6f8f7c', 0.6, 0.3, {}, { macro: 0.5 })
  M.plain('gold', '#d9a93c', 0.3, 0.9)
  M.plain('glass', '#1a2224', 0.07, 0.1, { envMapIntensity: 1.5 })
  M.plain('frame', '#2c3b33', 0.55)
  M.plain('door', '#3a2416', 0.5)
  M.plain('louvre', '#3b2519', 0.75)
  // furniture and monuments
  M.plain('iron', '#48606d', 0.5, 0.45, {}, { macro: 0.25 })
  M.plain('black', '#1b1d1e', 0.5, 0.4)
  M.plain('wood', '#7d5232', 0.65, 0, {}, { macro: 0.4 })
  M.plain('metal', '#a9adb0', 0.38, 0.75)
  M.plain('bronze', '#5a5344', 0.46, 0.45, {}, { macro: 0.8 })
  M.pbr('marble', 'painted_plaster_wall', 2.6, { color: '#cfd0ce' }, { macro: 0.4 })
  M.plain('whiteStone', '#ece8de', 0.55, 0, {}, { macro: 0.2 })
  M.plain('mosaic', '#4f9fb4', 0.35, 0, {}, { macro: 0.9 })
  M.plain('lampGlass', '#fff6df', 0.2, 0, { emissive: '#ffe9b8', emissiveIntensity: 0.12 })
  M.plain('greenPaint', '#1f4a38', 0.5, 0.1)
  M.plain('leaf', '#46642b', 0.9, 0, {}, { macro: 1.1 })
  M.plain('soil', '#4a3827', 1, 0, {}, { macro: 0.6 })
  M.plain('color', '#ffffff', 0.55)
  M.plain('awning', '#e9e2d3', 0.85, 0, { side: THREE.DoubleSide })
  return M
}
