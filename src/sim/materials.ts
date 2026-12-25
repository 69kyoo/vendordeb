import * as THREE from 'three'
import { paletteTexture } from './world/map'
export const shared = { time: { value: 0 }, /** Light of the lamp globes, above zero after dark. */ glow: { value: 0 }, /** Floodlights of the Nagytemplom. */ flood: { value: 0 } }
const NOISE = /* glsl */ `
float vdHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vdNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vdHash(i),vdHash(i+vec2(1,0)),f.x),mix(vdHash(i+vec2(0,1)),vdHash(i+vec2(1,1)),f.x),f.y);}
float vdFbm(vec2 p){return vdNoise(p)*.55+vdNoise(p*2.7+3.1)*.3+vdNoise(p*7.3+9.7)*.15;}`
/** Texture coordinates from the world position: along the wall and up, or along and down a roof slope. No unwrapping has to be downloaded. */
const PLACE = /* glsl */ `
vec4 vdP=vec4(transformed,1.);vec3 vdM=normal;
#ifdef USE_INSTANCING
vdP=instanceMatrix*vdP;vdM=normalize(mat3(instanceMatrix)*normal);
#endif
vdW=(modelMatrix*vdP).xyz;vdN=vdM;`
/** Chunks are stretched to their bounding box, so the normal is stretched the same way before three.js undoes it. */
const NORMAL = /* glsl */ `
vec3 objectNormal=normal;
#ifndef USE_INSTANCING
objectNormal*=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
#endif`
const BOX = /* glsl */ `vec2 vdBox(vec3 p,vec3 n){n=normalize(n);if(abs(n.y)>.995)return vec2(p.x,-p.z);vec3 t=normalize(vec3(n.z,0.,-n.x));return vec2(dot(p,t),dot(p,cross(n,t)));}`
function place(s: THREE.WebGLProgramParametersWithUniforms, extra = '', body = '') {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;varying vec3 vdN;${BOX}${extra}`).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}${body}`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;varying vec3 vdN;${NOISE}${BOX}`)
}
/** Photographed ground and roof surfaces, projected in world space. */
function boxed(m: THREE.MeshStandardMaterial, macro: number, grass = false) {
  m.onBeforeCompile = (s) => {
    place(s, '', '{vec2 q=vdBox(vdW,vdN);vMapUv=(mapTransform*vec3(q,1.)).xy;vNormalMapUv=(normalMapTransform*vec3(q,1.)).xy;vRoughnessMapUv=(roughnessMapTransform*vec3(q,1.)).xy;}')
    let col = `float mv=vdFbm(vdW.xz*.09+vdW.y*.11);float ms=vdFbm(vdW.xz*.7+vdW.y*.6);diffuseColor.rgb*=1.+(mv-.5)*${(macro * 1.3).toFixed(3)}+(ms-.5)*${(macro * 0.7).toFixed(3)};`
    if (grass) col += `{float g=vdFbm(vdW.xz*.35);float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.92,.2)*l*.72,.84)*mix(.62,1.1,g);}`
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${col}`)
  }
  m.customProgramCacheKey = () => `boxed${macro}${grass}`; return m
}
/**
 * Everything that is not photographed shares one material. A small table holds the colours of the Blender materials,
 * and the pattern number picks plaster, masonry, paving slabs, standing seams, mosaic, marble, bronze, wood or setts laid in rings.
 * `grainT` adds photographed grain on top: granite in the red channel (five by five tiles), plaster in the green one.
 */
const PATTERN = /* glsl */ `
vec4 vdA=texelFetch(palT,ivec2(0,vdRow),0),vdB=texelFetch(palT,ivec2(1,vdRow),0),vdC=texelFetch(palT,ivec2(2,vdRow),0),vdD=texelFetch(palT,ivec2(3,vdRow),0);
vec3 vdCol=vdA.rgb,vdNn=normalize(vdN),vdBump=vec3(0.);float vdRough=vdA.a,vdMetal=vdB.a;int vdK=int(vdC.a+.5);
{vec2 q=vdBox(vdW,vdN),gx=dFdx(q),gy=dFdy(q);float px=max(length(dFdx(vdW)),length(dFdy(vdW)));vec3 T=abs(vdNn.y)>.995?vec3(1.,0.,0.):normalize(vec3(vdNn.z,0.,-vdNn.x)),B=cross(vdNn,T);
float big=vdFbm(q*.35+vdNn.xz*7.),mid=vdFbm(q*1.9+3.7);
if(vdK==0){vdCol=mix(vdCol,vec3(.038,.033,.028),smoothstep(.42,.85,mid)*vdD.x);vdRough=clamp(vdRough+(mid-.5)*.25,.04,1.);}
else if(vdK==1){
 vec2 u=q/vdD.y;vec3 n=textureGrad(plasterN,u,gx/vdD.y,gy/vdD.y).xyz*2.-1.;float keep=1.-smoothstep(.01,.05,px);vdBump=(T*n.x+B*n.y)*.55*keep;vdCol*=.9+.2*mid;
 float st=vdNoise(vec2(q.x*3.2,q.y*.24))*.6+vdNoise(vec2(q.x*9.,q.y*.5))*.4;if(abs(vdNn.y)<.6)vdCol=mix(vdCol,mix(vdCol,vec3(.156,.133,.105),.6),smoothstep(.5,1.,st)*vdD.x*.7);
 vdCol=mix(vdCol,mix(vdCol,vec3(.254,.22,.168),.55),smoothstep(.4,.75,big)*vdD.x*.5);vdCol*=1.+(textureGrad(grainT,q/1.3,gx/1.3,gy/1.3).g-.5)*.8;}
else if(vdK==2||vdK==3){
 vec2 w=vdK==2?vdD.xy:vdD.zw,p=q;vec3 a=vdCol,b=vdB.rgb;float gap=vdK==2?vdD.z:.006;
 if(vdK==3){const float C=cos(-1.43),S=sin(-1.43);p=vec2(q.x*C-q.y*S,q.x*S+q.y*C);p=vec2(dot(q,vec2(cos(1.43),-sin(1.43))),dot(q,vec2(sin(1.43),cos(1.43))));float f=fract(p.x/vdD.x)*vdD.x,band=smoothstep(0.,px+.002,f)*(1.-smoothstep(vdD.y-px-.002,vdD.y,f));float bh=vdHash(vec2(floor(p.x/vdD.x),3.7));b=mix(b,bh<.4?vec3(.27,.225,.17):vec3(.29,.33,.36),vdD.x>4.&&vdD.x<5.?.5:0.);a=mix(a,b,band);b=a*.9;}
 float r=floor(p.y/w.y);vec2 c=vec2(p.x/w.x+mod(r,2.)*.5,p.y/w.y),id=floor(c),g=abs(fract(c)-.5)*w;vec2 e=w*.5-g;float d=min(e.x,e.y),h=vdHash(id+.37),far=smoothstep(w.y*.35,w.y*1.2,px);
 vec3 stone=mix(a,b,h)*mix(vdK==3?.9+.2*vdHash(id*1.7+5.):.86+.24*vdHash(id*1.7+5.),1.,far);float j=(1.-smoothstep(gap*.5,gap*.5+max(.004,px),d))*(1.-smoothstep(w.y*.1,w.y*.5,px)*.82);
 {vec2 t=vdK==3?(floor(vec2(vdHash(id+7.7),vdHash(id+2.9))*5.)+.12+.76*fract(c))/5.:q/.9;float ts=vdK==3?.76/(5.*w.x):1./.9;vec2 gr=textureGrad(grainT,t,gx*ts,gy*ts).rg;stone*=1.+(vdK==3?gr.r-.5:gr.g-.5)*(vdK==3?1.15:.9);}
 vdCol=mix(stone,vdC.rgb,j*(vdK==3?.62:.9));vdCol*=.92+.16*mid;vec2 s=sign(fract(c)-.5);float k=(1.-smoothstep(0.,.018,d))*(1.-smoothstep(.004,.02,px));vdBump=(e.x<e.y?T*s.x:B*s.y)*k*.6;
 if(vdK==3){vdCol=mix(vdCol*vec3(.8,.79,.77),vdCol*vec3(.45,.43,.41),smoothstep(.5,.78,vdFbm(q*.12))*.42);vdCol=mix(vdCol,vdCol*.45,smoothstep(.66,.8,vdFbm(q*1.7+9.))*.3);vdRough=clamp(.62+.3*vdFbm(q*.6),.4,.95);}else vdCol=mix(vdCol,vec3(.072,.061,.045),smoothstep(.45,.85,big)*.35);}
else if(vdK==9){
 vec2 p=vdW.xz-vdD.zw;float r=length(p),k0=floor(r/vdD.x),n=max(6.,floor(6.2832*(k0+.5)*vdD.x/vdD.y));vec2 c=vec2((atan(p.y,p.x)/6.2832+.5)*n+mod(k0,2.)*.5,r/vdD.x),id=vec2(mod(floor(c.x),n),k0),w=vec2(6.2832*r/n,vdD.x),e=w*.5-abs(fract(c)-.5)*w;float d=min(e.x,e.y),h=vdHash(id+.37),far=smoothstep(.06,.24,px),b=mod(floor(k0/4.),3.);
 vec3 s=mix(vdCol,b<.5?vdCol*.93:b<1.5?vdB.rgb:vdC.rgb,.75);s*=mix(.78+.4*h,1.,far);vec2 t=(floor(vec2(h,vdHash(id+2.9))*5.)+.15+.7*fract(c))/5.;s*=1.+(textureGrad(grainT,t,gx*.7,gy*.7).r-.5)*1.1*(1.-far);
 float j=(1.-smoothstep(.004,.004+max(.005,px),d))*(1.-smoothstep(.03,.12,px)*.8);vdCol=mix(s,vec3(.11,.1,.085),j*.72)*(.9+.2*mid);vdRough=.8;}
else if(vdK==4){vdCol=mix(vdCol,vdB.rgb,smoothstep(.4,.8,big)*.4);float f=abs(fract(q.x/vdD.x)-.5)*vdD.x,k=1.-smoothstep(.018,.03,vdD.x*.5-f);vdBump=T*sign(fract(q.x/vdD.x)-.5)*k*.8*(1.-smoothstep(.02,.1,px));vdCol*=1.-.25*k*(1.-smoothstep(.02,.1,px));}
else if(vdK==5||vdK==6){vec2 p=q*(vdK==5?28.:1.4);vec2 i=floor(p);float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=i+vec2(x,y);float h=vdHash(o+.5);vec2 v=o+vec2(h,vdHash(o+17.3))-p;float l=dot(v,v);if(l<d1){d2=d1;d1=l;id=h;}else d2=min(d2,l);}
 float e=sqrt(d2)-sqrt(d1),j=(1.-smoothstep(.04,.1,e))*(1.-smoothstep(.3,1.2,px*(vdK==5?28.:1.4)));vdCol=vdK==5?mix(mix(vdCol,vdD.x>.5?mix(vdCol,vdB.rgb,.5):vec3(.063,.44,.508),smoothstep(0.,.5,id)),vdB.rgb,smoothstep(.55,1.,id)):mix(vdCol,vdB.rgb,vdFbm(q*2.2));vdCol=mix(vdCol,vdC.rgb,j);}
else if(vdK==7){float up=clamp(vdNn.y*.5+.5,0.,1.)*mid;vdCol=mix(vdCol,vdB.rgb,smoothstep(.22,.6,up)*.85);vdRough=.32+.3*mid;}
else if(vdK==8){float g=vdNoise(vec2(q.x*4.,q.y*56.)+vdHash(floor(q*9.))*0.)*.6+vdNoise(vec2(q.x*9.,q.y*140.))*.4;vdCol=mix(vdCol,vdB.rgb,mix(smoothstep(.25,.75,g),.5,smoothstep(.004,.03,px)));}
}
diffuseColor.rgb=mix(vec3(dot(vdCol,vec3(.3,.6,.1))),vdCol,vdK==1?.84:.94);`
/**
 * Night light worked out per pixel instead of with real lamps, after a blue-hour photograph: floodlights on the ground throw amber up
 * the front and the towers, undersides of cornices catch most of it, side walls little. The table's last number tells what shines.
 */
const NIGHT = /* glsl */ `vec3 vdLit=vec3(0.);
if(glow>0.&&vdK<2){
 if(vdD.w>1.5&&vdD.w<2.5)totalEmissiveRadiance+=vec3(1.,.74,.42)*glow;
 else if(vdD.w>2.5)totalEmissiveRadiance+=vec3(1.,.86,.62)*glow*.3*(.75+.25*smoothstep(1.,5.,vdW.y));
}
if(flood>0.&&(vdD.w==1.&&vdK==1||vdK==3)){
 vec2 c=vec2(vdW.x+7.,-vdW.z-57.65);float u=dot(c,vec2(.938,.347)),v=dot(c,vec2(.347,-.938)),h=vdW.y;vec3 n=normalize(vdN);float nu=dot(n.xz,vec2(.938,-.347)),nv=dot(n.xz,vec2(.347,.938));
 if(vdK==3){float d=max(v-3.,0.)+max(abs(u)-24.,0.);if(v>0.)vdLit=vec3(1.,.6,.2)*.1*exp(-d*.16);}
 else{
  float front=smoothstep(-18.,-9.,v),up=max(0.,-n.y),face=max(0.,nv),side=abs(nu)*(.3+.7*smoothstep(-2.5,-.2,v));
  float low=mix(.45,1.2,smoothstep(.8,4.5,h))*mix(1.,.62,smoothstep(6.,16.,h)),k=h<19.4?low:v>-1.5?mix(.62,.4,smoothstep(19.4,28.,h)):mix(.5,.34,smoothstep(20.,40.,h));
  float a=face*(.62+.2*vdFbm(vec2(u*.35,h*.12)))+side*.62+up*1.7+.04;a*=mix(.16,1.,front);
  vec3 tone=mix(vec3(1.,.42,.03),vec3(1.,.6,.17),clamp(face*1.1-up,0.,1.)*mix(.75,1.,smoothstep(18.,24.,h)));
  vdLit=tone*a*k;}
 totalEmissiveRadiance+=diffuseColor.rgb*vdLit*flood;
}`
function shared_(rows: number[][], plaster: THREE.Texture, grain: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), pal = paletteTexture(rows)
  m.onBeforeCompile = (s) => {
    s.uniforms.glow = shared.glow; s.uniforms.flood = shared.flood; s.uniforms.palT = { value: pal }; s.uniforms.plasterN = { value: plaster }; s.uniforms.grainT = { value: grain }; place(s, 'attribute float pal;flat varying int vdRow;', 'vdRow=int(pal+.5);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2D palT;uniform sampler2D plasterN;uniform sampler2D grainT;uniform float glow,flood;flat varying int vdRow;').replace('#include <color_fragment>', PATTERN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vdRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vdMetal;').replace('#include <emissivemap_fragment>', NIGHT)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(vdBump,0.)).xyz);')
  }
  m.customProgramCacheKey = () => 'palette'; return m
}
/** Window panes: see-through straight on, a mirror of the sky at a slant. */
function pane(color: string, base: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.04, metalness: 0.55, transparent: true, depthWrite: false, envMapIntensity: 1.25 })
  m.onBeforeCompile = (s) => { place(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{float c=1.-abs(dot(normalize(vViewPosition),normal));diffuseColor.a=mix(${base.toFixed(2)},1.,c*c*c);}\n#include <opaque_fragment>`) }
  m.customProgramCacheKey = () => `pane${base}`; return m
}
/** Rippling water and the moving streaks of the jets. */
function liquid(color: string, opacity: number, jet = false) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: jet ? 0.25 : 0.06, transparent: true, opacity, depthWrite: !jet, envMapIntensity: 1.2 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = shared.time; place(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;')
    s.fragmentShader = jet ? s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=smoothstep(.3,.75,vdNoise(vec2(vdW.x*9.+vdW.z*7.,vdW.y*5.-uT*9.)));')
      : s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec2 q=vdW.xz;vec2 d=vec2(0.);for(int i=0;i<4;i++){float f=2.6+float(i)*2.3;vec2 k=vec2(cos(float(i)*2.1),sin(float(i)*2.1));d+=k*cos(dot(q,k)*f+uT*(1.6+float(i)*.7))*.045;}normal=normalize(normal+(viewMatrix*vec4(d.x,0.,d.y,0.)).xyz);')
  }
  m.customProgramCacheKey = () => `liquid${jet}`; return m
}
export function createMaterials(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer, palette: number[][]) {
  const tl = new THREE.TextureLoader(manager), aniso = Math.min(12, renderer.capabilities.getMaxAnisotropy()), all: Record<string, THREE.Material> = {}
  const tex = (url: string, srgb: boolean, size = 1) => { const t = tl.load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); return t }
  /** PBR set from public/textures; `size` is the real width of one tile in metres. */
  const pbr = (key: string, set: string, size: number, color: string, macro: number, bump = 1, grass = false) => {
    const b = `textures/${set}`; all[key] = boxed(new THREE.MeshStandardMaterial({ map: tex(`${b}_diff.jpg`, true, size), normalMap: tex(`${b}_nor.jpg`, false, size), roughnessMap: tex(`${b}_arm.jpg`, false, size), color, normalScale: new THREE.Vector2(bump, bump) }), macro, grass)
  }
  pbr('walk', 'concrete_pavement_02', 2.4, '#dccba6', 0.35); pbr('yard', 'concrete_pavement_02', 3, '#b9b2a4', 0.5); pbr('foot', 'concrete_pavement_02', 2, '#efe4cb', 0.35)
  pbr('cycle', 'worn_asphalt', 3, '#ffb0a0', 0.3); pbr('lane', 'asphalt_02', 3.4, '#dcdad6', 0.5); pbr('road', 'asphalt_02', 4, '#c4c4c6', 0.4)
  pbr('soil', 'brown_mud_leaves_01', 1.8, '#c9b8a4', 0.4); pbr('grass', 'leafy_grass', 2.6, '#dfe6cf', 0.3, 1.4, true)
  pbr('roof0', 'clay_roof_tiles_02', 2.4, '#d9ab98', 0.5, 1.3); pbr('roof1', 'grey_roof_tiles_02', 2.4, '#b9b0a8', 0.5); pbr('roof2', 'asphalt_02', 5, '#cfcbc3', 0.6); pbr('roof3', 'clay_roof_tiles_02', 2.4, '#a5796c', 0.5, 1.3)
  const picture = (key: string, file: string, p: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ map: tex(`textures/map/${file}`, true), roughness: 0.5, ...p }); m.onBeforeCompile = (s) => place(s); m.customProgramCacheKey = () => 'picture'; all[key] = m }
  picture('dial', 'dial_dark.png'); picture('dialW', 'dial_light.png'); picture('img:medallion.png', 'medallion.png', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  all.uber = shared_(palette, tex('textures/painted_plaster_wall_nor.jpg', false), tex('textures/grain.jpg', false))
  all.glass = pane('#6f8188', 0.34); all.pglass = pane('#a9c6cc', 0.28); (all.pglass as THREE.Material).side = THREE.DoubleSide
  all.water = liquid('#3f8fa6', 0.6); all.waterG = liquid('#7f9a8c', 0.42); all.foam = liquid('#ffffff', 0.75, true)
  return { all }
}
