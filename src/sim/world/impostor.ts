import * as THREE from 'three'
import { MIRROR_LAYER } from '../mirror'
/** Directions every tree is photographed from, and the edge of one picture in pixels. */
export const VIEWS = 8
const SIZE = 256, PAD = 1.06
export interface Model { leaves: THREE.BufferGeometry; bark: THREE.BufferGeometry; leafMap: THREE.Texture; barkMap: THREE.Texture; tint: string; barkTint: string }
/** One picture per species and direction: colour (as a square root, so that dark greens keep their steps) in one, the way the surface faces in the other. */
function photograph(r: THREE.WebGLRenderer, models: Model[]) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, VIEWS, models.length, 0, 0, 10), mode = { value: 0 }, size: THREE.Vector2[] = [], made: THREE.Material[] = []; cam.position.z = 5; cam.updateMatrixWorld()
  models.forEach((o, k) => {
    o.leaves.computeBoundingBox(); let R = 0; for (const g of [o.leaves, o.bark]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) R = Math.max(R, Math.hypot(p.getX(i), p.getZ(i))) } const H = o.leaves.boundingBox!.max.y * 1.02; R *= PAD; size.push(new THREE.Vector2(R, H))
    for (const [g, map, tint, leaf] of [[o.bark, o.barkMap, o.barkTint, 0], [o.leaves, o.leafMap, o.tint, 1]] as const) {
      map.updateMatrix(); const m = new THREE.ShaderMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !!leaf, uniforms: { map: { value: map }, at: { value: map.matrix }, tint: { value: new THREE.Color(tint) }, leaf: { value: leaf }, mode },
        vertexShader: 'uniform mat3 at;varying vec2 u;varying vec3 n,c;void main(){u=(at*vec3(uv,1.)).xy;n=normal;c=vec3(1.);\n#ifdef USE_COLOR\nc=color.rgb;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform sampler2D map;uniform vec3 tint;uniform float leaf,mode;varying vec2 u;varying vec3 n,c;void main(){vec4 t=texture2D(map,u);if(leaf>.5&&t.a<.4)discard;gl_FragColor=mode<.5?vec4(sqrt(clamp(t.rgb*tint*c,0.,1.)),1.):vec4(normalize(n)*.5+.5,leaf);}' }); made.push(m)
      for (let v = 0; v < VIEWS; v++) { const q = new THREE.Mesh(g, m); q.matrixAutoUpdate = q.frustumCulled = false; q.matrix.makeTranslation(v + 0.5, k, 0).multiply(new THREE.Matrix4().makeScale(0.5 / R, 1 / H, 0.5 / R)).multiply(new THREE.Matrix4().makeRotationY((-v / VIEWS) * Math.PI * 2)); scene.add(q) }
    }
  })
  const was = r.getRenderTarget(), need = r.shadowMap.needsUpdate, back = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); r.shadowMap.needsUpdate = false
  const shots = [0, 1].map((i) => { const t = new THREE.WebGLRenderTarget(VIEWS * SIZE, models.length * SIZE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); mode.value = i; r.setClearColor(i ? 0x808080 : 0x59663b, 0); r.setRenderTarget(t); r.clear(); r.render(scene, cam); return t })
  r.setRenderTarget(was); r.setClearColor(back, alpha); r.shadowMap.needsUpdate = need; made.forEach((m) => m.dispose()); return { shots, size }
}
/** Trees far away: a flat picture that turns with the viewer and is lit like the tree it shows. All species share one draw call. */
export class Impostors {
  readonly mesh: THREE.InstancedMesh; private kind: THREE.InstancedBufferAttribute; private shots: THREE.WebGLRenderTarget[]; readonly material: THREE.MeshStandardMaterial
  constructor(r: THREE.WebGLRenderer, models: Model[], max: number) {
    const { shots, size } = photograph(r, models), N = models.length; this.shots = shots; const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); this.kind = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('kind', this.kind)
    const m = (this.material = new THREE.MeshStandardMaterial({ roughness: 1, alphaTest: 0.36 }))
    m.onBeforeCompile = (s) => {
      s.uniforms.shotC = { value: shots[0].texture }; s.uniforms.shotN = { value: shots[1].texture }; s.uniforms.span = { value: size }
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float kind;uniform vec2 span[${N}];varying vec2 vdUv;flat varying vec3 vdV;flat varying vec4 vdT;`)
        .replace('#include <project_vertex>', `vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz,D=cameraPosition-o,c0=instanceMatrix[0].xyz,c2=instanceMatrix[2].xyz;float w=length(c0);D.y=0.;D=normalize(D+vec3(1e-5,0.,0.));vec2 S=span[int(kind+.5)];
vec3 P=o+vec3(D.z,0.,-D.x)*position.x*2.*S.x*w+vec3(0.,1.,0.)*position.y*S.y*length(instanceMatrix[1].xyz);vec4 mvPosition=viewMatrix*vec4(P,1.);gl_Position=projectionMatrix*mvPosition;
float a=(atan(dot(D,c0),dot(D,c2))/6.2831853+1.)*${VIEWS}.;vdV=vec3(mod(floor(a),${VIEWS}.),mod(floor(a)+1.,${VIEWS}.),smoothstep(.2,.8,fract(a)));vdT=vec4(c0.xz/w,c2.xz/w);vdUv=vec2(position.x+.5,(position.y+kind)/${N}.);`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D shotC,shotN;varying vec2 vdUv;flat varying vec3 vdV;flat varying vec4 vdT;vec4 vdShot(sampler2D t){return mix(texture2D(t,vec2((vdV.x+vdUv.x)/${VIEWS}.,vdUv.y)),texture2D(t,vec2((vdV.y+vdUv.x)/${VIEWS}.,vdUv.y)),vdV.z);}`)
        .replace('#include <color_fragment>', 'vec4 vdC=vdShot(shotC),vdN4=vdShot(shotN);diffuseColor=vec4(vdC.rgb*vdC.rgb*mix(vec3(1.),vColor.rgb,vdN4.a),vdC.a);')
        .replace('#include <normal_fragment_begin>', 'vec3 vdL=vdN4.xyz*2.-1.,normal=normalize((viewMatrix*vec4(vdL.x*vdT.x+vdL.z*vdT.z,vdL.y,vdL.x*vdT.y+vdL.z*vdT.w,0.)).xyz),nonPerturbedNormal=normal;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{float bk=saturate(-dot(normal,directionalLights[0].direction));reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.95,1.,.35)*bk*.16*vdN4.a;
reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*vec3(1.75,1.7,1.45)+directionalLights[0].color*diffuseColor.rgb*vec3(.05,.06,.02);}
#endif`)
    }
    m.customProgramCacheKey = () => 'impostor'; this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.layers.enable(MIRROR_LAYER)
  }
  private n = 0
  begin() { this.n = 0 }
  add(kind: number, m: THREE.Matrix4, c: THREE.Color) { this.mesh.setMatrixAt(this.n, m); this.mesh.setColorAt(this.n, c); this.kind.setX(this.n++, kind) }
  end() { this.mesh.count = this.n; if (!this.n) return; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = this.kind.needsUpdate = true }
  dispose() { this.shots.forEach((t) => t.dispose()) }
}
