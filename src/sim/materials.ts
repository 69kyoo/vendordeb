import * as THREE from 'three'
import { BOUNDS } from './bounds'
import { rng } from './geo'
import type { CityData, P2 } from './types'
import { paletteTexture } from './world/map'
export const shared = { /** Headlights: from the map into the car's own frame (x ahead, y up), and their strength. A light of its own would make every material dearer. */ beamM: { value: new THREE.Matrix4() }, beam: { value: 0 }, time: { value: 0 }, /** How far leaves sway, 1 in the normal breeze. */ gust: { value: 1 }, /** Share of the picture that is drawn: textures and joints are kept as sharp as the finished picture. */ fine: { value: 1 }, /** Baked soft shade of the ground and the wear of the carriageways, both seen from above. */ shadeT: { value: null as THREE.Texture | null }, wearT: { value: null as THREE.Texture | null }, /** Light of the lamp globes, above zero after dark. */ glow: { value: 0 }, /** Floodlights of the Nagytemplom. */ flood: { value: 0 }, /** Street lamps and lit rooms in the real night, and the map of where the lamps' light falls. */ lamps: { value: 0 }, lampT: { value: null as THREE.Texture | null },
  /** How hard it is raining, 0 to 1. */ rain: { value: 0 }, /** How much rain still lies on the ground, 0 to 1. */ wet: { value: 1 }, /** The city upside down as the wet ground shows it, the way into that picture, and whether there is one. */ mirrorT: { value: null as THREE.Texture | null }, mirrorM: { value: new THREE.Matrix4() }, mirrorK: { value: 0 } }
/** Tilts the normal along the slope of a height in metres, so that cracks catch the light without any geometry. */
const CARVE = /* glsl */ `vec3 vdCarve(vec3 n,float h){vec3 a=dFdx(vdW),b=dFdy(vdW),u=cross(b,n),v=cross(n,a);float d=dot(a,u);return normalize(abs(d)*n-sign(d)*(dFdx(h)*u+dFdy(h)*v)+n*1e-9);}`
const NOISE = /* glsl */ `
float vdHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vdNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vdHash(i),vdHash(i+vec2(1,0)),f.x),mix(vdHash(i+vec2(0,1)),vdHash(i+vec2(1,1)),f.x),f.y);}
float vdFbm(vec2 p){return vdNoise(p)*.55+vdNoise(p*2.7+3.1)*.3+vdNoise(p*7.3+9.7)*.15;}`
/** Texture coordinates from the world position: along the wall and up, or along and down a roof slope. No unwrapping has to be downloaded. */
const PLACE = /* glsl */ `
vec4 vdP=vec4(transformed,1.);vec3 vdM=normal;
#ifdef USE_BATCHING
vdP=batchingMatrix*vdP;vdM=normalize(mat3(normalize(batchingMatrix[0].xyz),normalize(batchingMatrix[1].xyz),normalize(batchingMatrix[2].xyz))*normal);
#endif
vdW=(modelMatrix*vdP).xyz;vdN=vdM;`
/** Chunks are stretched to their bounding box, so the normal is stretched the same way before three.js undoes it. */
const NORMAL = /* glsl */ `
vec3 objectNormal=normal;
#ifdef USE_BATCHING
objectNormal*=vec3(length(batchingMatrix[0].xyz),length(batchingMatrix[1].xyz),length(batchingMatrix[2].xyz));
#endif`
const BOX = /* glsl */ `vec2 vdBox(vec3 p,vec3 n){n=normalize(n);if(abs(n.y)>.995)return vec2(p.x,-p.z);vec3 t=normalize(vec3(n.z,0.,-n.x));return vec2(dot(p,t),dot(p,cross(n,t)));}`
/** Baked shade dims only the light of the sky, never the sun; light bouncing about in corners turns a little warm. */
const SHADE = /* glsl */ `
{float s=vdSh();vec3 k=mix(vec3(.2,.17,.14),vec3(1.),pow(vec3(s),vec3(.82,.9,1.)));reflectedLight.indirectDiffuse*=k;reflectedLight.indirectSpecular*=mix(.22,1.,s);}`
/**
 * Rain that has not dried yet. One mask drives everything: wet stone turns darker but stays rough, about 0.45, so it only shimmers.
 * Standing water alone is a mirror. While it rains no open ground stays dry. Water gathers in hollows, along kerbs and in the wheel tracks, and never under a roof.
 */
const WET = /* glsl */ `
void vdSoak(inout vec3 col,float low){if(wet<=0.||vdN.y<.9||vdW.y>.3)return;
float b=vdFbm(vdW.xz*.05+11.)*.72+vdFbm(vdW.xz*.42+4.)*.28+low+(vdNoise(vdW.xz*3.1)-.5)*.035+(wet-1.)*.45+rain*.06,open=smoothstep(.3,.6,vdSh());
vdWetA=max(smoothstep(.39,.54,b),min(1.,rain*2.5))*open;vdPud=smoothstep(.635,.665,b)*open;col*=mix(vec3(1.),vec3(.62,.61,.61),vdWetA)*mix(1.,.72,vdPud);}
float vdDamp(float r){return mix(r*mix(1.,mix(.6,.5,rain),vdWetA),.045,vdPud);}`
/** Rings that falling drops draw on standing water, as a slope. */
const RINGS = /* glsl */ `
vec2 vdRings(vec2 p){vec2 s=vec2(0.);for(int i=0;i<3;i++){float o=float(i);vec2 q=p*(1.9+o*.9)+o*5.3,c=floor(q),f=fract(q);float h=vdHash(c+o*17.),a=vdT*(1.1+.4*h)+h*9.,t=fract(a),k=vdHash(c+floor(a)*1.37+o);if(k>.25+.75*rain)continue;
vec2 d=f-vec2(.32+.36*fract(k*17.),.32+.36*fract(k*71.));float l=length(d),w=(l-t*.3)/.05;if(abs(w)<1.)s+=d/max(l,1e-3)*sin(w*3.1416)*(1.-t)*(1.-t);}return s;}`
/** Street lamps: strength and direction come from a map seen from above, so any number of them costs one look-up. */
const LAMPS = /* glsl */ `
if(lamps>0.){vec3 n=inverseTransformDirection(normal,viewMatrix);vec4 L=texture2D(lampT,vdAt(vdW.xz+VDOUT));float e=L.r*L.r*4.;if(e>.002){float H=L.a*12.;vec3 d=vec3((L.g*2.-1.)*20.,H-vdW.y,(L.b*2.-1.)*20.);float r=dot(d.xz,d.xz);
 e*=min((r+H*H)/(r+d.y*d.y+1.),3.)*smoothstep(H+2.2,H-.6,vdW.y);reflectedLight.directDiffuse+=vec3(1.,.63,.31)*lamps*9.*e*(max(dot(n,normalize(d)),0.)*(1.-VDWRAP)+VDWRAP)*BRDF_Lambert(material.diffuseColor);}}`
/** Street lamps for everything outside the town's own materials: trees, flowers, the car, the player's body. */
export function lampLit(m: THREE.Material) {
  const own = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey(); if (m.userData.lit || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return; m.userData.lit = true
  m.onBeforeCompile = (s, r) => {
    own(s, r); s.uniforms.lampT = shared.lampT; s.uniforms.lamps = shared.lamps
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vdW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvdW=transpose(mat3(viewMatrix))*mvPosition.xyz+cameraPosition;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;uniform sampler2D lampT;uniform float lamps;vec2 vdAt(vec2 p){return ${AT};}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LAMPS.replace('VDOUT', 'n.xz*.3').replaceAll('VDWRAP', '.35')}`)
  }
  m.customProgramCacheKey = () => `lit${key}`; m.needsUpdate = true
}
/** The mirror picture takes the place of the sky's reflection. Rough ground reads it blurred, more so up and down than sideways. */
const MIRROR = /* glsl */ `
if(vdWetA>.01&&mirrorK>0.){vec4 h=mirrorM*vec4(vdW,1.);vec2 u=h.xy/h.w;vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
 u+=(normal-up).xy*vec2(.16,.3)*(1.-.6*vdPud);float ro=material.roughness,l=max(0.,7.2*sqrt(ro)-.9),s=.0035+.05*ro,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 vec3 c=textureLod(mirrorT,u+vec2(j*s*.4,j*s),l).rgb*.4+textureLod(mirrorT,u+vec2(-j*s*.4,(j+1.)*s),l).rgb*.3+textureLod(mirrorT,u+vec2(j*s*.3,(j-1.)*s),l).rgb*.3;
 vec2 e=smoothstep(vec2(-.02),vec2(.03),u)*smoothstep(vec2(-.02),vec2(.03),1.-u);radiance=mix(radiance,c,smoothstep(0.,.35,vdWetA)*mirrorK*e.x*e.y);}
radiance*=mix(1.,.5,vdWetA*(1.-vdPud)); // the thin film on stone is broken by its grain`
const BEAM = /* glsl */ `
if(beam>0.){vec3 q=(beamM*vec4(vdW,1.)).xyz,n=mat3(beamM)*inverseTransformDirection(normal,viewMatrix);if(q.x>2.1&&q.x<90.)for(int i=0;i<2;i++){vec3 d=q-vec3(1.95,.64,float(i)*1.3-.65);vec2 a=d.yz/d.x;float r=dot(d,d),e=22000./(r+60.)*pow(max(-dot(n,d)/sqrt(r),0.),.55);
 reflectedLight.directDiffuse+=vec3(1.,.93,.82)*beam*e/(1.+.12*e)*exp(-a.y*a.y*5.)*(smoothstep(.035,-.03,a.x)*.96+.04)*smoothstep(90.,45.,q.x)*BRDF_Lambert(mix(material.diffuseColor,vec3(.24),.3));}}`
const AREA = `vec2((vdW.x-(${BOUNDS.x0.toFixed(1)}))/${(BOUNDS.x1 - BOUNDS.x0).toFixed(1)},(-vdW.z-(${BOUNDS.y0.toFixed(1)}))/${(BOUNDS.y1 - BOUNDS.y0).toFixed(1)})`
const AT = AREA.replaceAll('vdW.x', 'p.x').replaceAll('vdW.z', 'p.y')
function place(s: THREE.WebGLProgramParametersWithUniforms, extra = '', body = '') {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;varying vec3 vdN;attribute float shade;varying float vdS;${BOX}${extra}`).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}vdS=shade;${body}`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;varying vec3 vdN;varying float vdS;uniform sampler2D shadeT,wearT,mirrorT,lampT;uniform float lamps,rain,vdT;uniform mat4 mirrorM,beamM;uniform float beam,fine,wet,mirrorK;float vdWetA=0.,vdPud=0.;${NOISE}${BOX}
vec2 vdMap(){return ${AREA};}
vec2 vdAt(vec2 p){return ${AT};}
float vdSh(){vec2 m=vdMap();if(vdN.y>.9&&vdW.y<.3&&all(greaterThan(m,vec2(0.)))&&all(lessThan(m,vec2(1.))))return texture2D(shadeT,m).r;return vdS;}${WET}${RINGS}`).replace('#include <aomap_fragment>', SHADE).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${MIRROR}${BEAM}${LAMPS.replace('VDOUT', 'normalize(vdN).xz*1.1').replaceAll('VDWRAP', '.1')}`)
  s.uniforms.shadeT = shared.shadeT; s.uniforms.wearT = shared.wearT; s.uniforms.fine = shared.fine; for (const n of ['wet', 'mirrorT', 'mirrorM', 'mirrorK', 'beamM', 'beam', 'lampT', 'lamps', 'rain'] as const) s.uniforms[n] = shared[n]; s.uniforms.vdT = shared.time
}
/** Sharper textures for a picture that is drawn small and put together from several frames. Only for materials that keep three.js' own texture steps, so it comes last. */
function crisp(s: THREE.WebGLProgramParametersWithUniforms) {
  for (const [k, v, u] of [['map', 'map', 'vMapUv'], ['normal', 'normalMap', 'vNormalMapUv'], ['roughnessmap', 'roughnessMap', 'vRoughnessMapUv']]) { const c = k === 'normal' ? 'normal_fragment_maps' : `${k}_fragment`; s.fragmentShader = s.fragmentShader.replace(`#include <${c}>`, (THREE.ShaderChunk as Record<string, string>)[c].replaceAll(`texture2D( ${v}, ${u} )`, `texture2D( ${v}, ${u}, log2(fine) )`)) }
}
/** What years of traffic leave behind: polished wheel tracks, dust along the kerb, patches with sealed edges and cracks. The places come from `wear`. */
const ASPHALT = /* glsl */ `
{vec3 w=texture2D(wearT,vdMap(),log2(fine)).rgb;float px=max(length(dFdx(vdW)),length(dFdy(vdW)))*fine,n=vdFbm(vdW.xz*2.3);
diffuseColor.rgb*=1.+w.r*(.13+.1*(n-.5));vdDull-=w.r*.16;
float p=smoothstep(.42,.58,w.b),e=smoothstep(.2,.45,w.b)*(1.-smoothstep(.55,.8,w.b));diffuseColor.rgb*=mix(1.,.74+.12*n,p)*(1.-.3*e);vdDull+=p*.08-e*.2;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.185,.15)*(.7+.6*n),smoothstep(.25,.9,w.g)*(.35+.4*n));
vec2 q=vdW.xz+(vec2(vdNoise(vdW.xz*1.7),vdNoise(vdW.zx*1.7+5.))-.5)*1.1;float c=abs(vdNoise(q*.33)-.5)*3.,c2=abs(vdNoise(q*.9+17.)-.5)*1.1,a=smoothstep(.5,.72,vdFbm(vdW.xz*.045+3.)),wd=max(.012,px*.7);
float cr=max((1.-smoothstep(wd*.4,wd*1.4,c)),(1.-smoothstep(wd*.4,wd*1.4,c2))*smoothstep(.62,.8,vdFbm(vdW.xz*.11)))*a*(1.-p)*min(1.,.012/wd+.12);diffuseColor.rgb*=1.-.62*cr;vdDeep=-.011*cr-.006*e;vdLow=.05*w.r+.13*smoothstep(.15,.9,w.g)+.05*e;
float oil=smoothstep(.74,.9,vdNoise(vdW.xz*.8+40.))*(1.-w.r)*.22;diffuseColor.rgb*=1.-oil;vdDull-=oil*.7;}`
/** Photographed ground and roof surfaces, projected in world space. */
function boxed(m: THREE.MeshStandardMaterial, macro: number, grass = false, road = false, ground = false) {
  m.onBeforeCompile = (s) => {
    place(s, '', '{vec2 q=vdBox(vdW,vdN);vMapUv=(mapTransform*vec3(q,1.)).xy;vNormalMapUv=(normalMapTransform*vec3(q,1.)).xy;vRoughnessMapUv=(roughnessMapTransform*vec3(q,1.)).xy;}')
    let col = `float mv=vdFbm(vdW.xz*.09+vdW.y*.11);float ms=vdFbm(vdW.xz*.7+vdW.y*.6);diffuseColor.rgb*=1.+(mv-.5)*${(macro * 1.3).toFixed(3)}+(ms-.5)*${(macro * 0.7).toFixed(3)};`
    if (grass) col += `{float g=vdFbm(vdW.xz*.35);float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.92,.2)*l*.72,.84)*mix(.62,1.1,g);}`
    if (road) col += ASPHALT
    if (ground) col += 'vdSoak(diffuseColor.rgb,vdLow);'
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${col}`)
    s.fragmentShader = s.fragmentShader.replace('vec4 diffuseColor', 'float vdDull=0.,vdDeep=0.,vdLow=0.;vec4 diffuseColor')
    if (road) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vdW;${CARVE}`).replace('varying vec3 vdW;varying vec3 vdN;', 'varying vec3 vdN;')
    if (ground) s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `roughnessFactor=vdDamp(clamp(${road ? 'mix(roughnessFactor,.85,.6)+vdDull' : 'roughnessFactor'},.3,1.));\n#include <metalnessmap_fragment>`)
      .replace('#include <lights_physical_fragment>', `{${road ? 'vec3 c=vdCarve(vec3(0.,1.,0.),vdDeep);normal=normalize(normal+(viewMatrix*vec4(c-vec3(0.,1.,0.),0.)).xyz);' : ''}normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,max(vdPud,vdWetA*.1)));if(rain>0.&&vdWetA>.05){vec2 r=vdRings(vdW.xz)*.95*max(vdPud,vdWetA*.3)*smoothstep(24.,8.,length(vViewPosition));normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz);}}\n#include <lights_physical_fragment>`)
    crisp(s)
  }
  m.customProgramCacheKey = () => `boxed${macro}${grass}${road}${ground}`; return m
}
/**
 * Everything that is not photographed shares one material. A small table holds the colours of the Blender materials,
 * and the pattern number picks plaster, masonry, paving slabs, standing seams, mosaic, marble, bronze, wood or setts laid in rings.
 * `grainT` adds photographed grain on top: granite in the red channel (five by five tiles), plaster in the green one.
 */
const PATTERN = /* glsl */ `
vec4 vdA=texelFetch(palT,ivec2(0,vdRow),0),vdB=texelFetch(palT,ivec2(1,vdRow),0),vdC=texelFetch(palT,ivec2(2,vdRow),0),vdD=texelFetch(palT,ivec2(3,vdRow),0);
vec3 vdCol=vdA.rgb,vdNn=normalize(vdN),vdBump=vec3(0.);float vdGap=0.;float vdRough=vdA.a,vdMetal=vdB.a;int vdK=int(vdC.a+.5);
{vec2 q=vdBox(vdW,vdN),gx=dFdx(q)*fine,gy=dFdy(q)*fine;float px=max(length(dFdx(vdW)),length(dFdy(vdW)))*fine;vec3 T=abs(vdNn.y)>.995?vec3(1.,0.,0.):normalize(vec3(vdNn.z,0.,-vdNn.x)),B=cross(vdNn,T);
float big=vdFbm(q*.35+vdNn.xz*7.),mid=vdFbm(q*1.9+3.7);
if(vdK==0){vdCol*=1.+(big-.5)*.2+(mid-.5)*.12+(vdNoise(q*95.)*.6+vdNoise(q*260.+7.)*.4-.5)*.16*(1.-smoothstep(.002,.012,px));vdRough=clamp(vdRough+(big-.5)*.16,.04,1.);vdCol=mix(vdCol,vec3(.038,.033,.028),smoothstep(.42,.85,mid)*vdD.x);vdRough=clamp(vdRough+(mid-.5)*.25,.04,1.);}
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
 vdCol=mix(stone,vdC.rgb,j*(vdK==3?.62:.9));vdGap=j*.045+(h-.5)*.03*(1.-far);vdCol*=.92+.16*mid;vec2 s=sign(fract(c)-.5);float k=(1.-smoothstep(0.,.018,d))*(1.-smoothstep(.004,.02,px));vdBump=(e.x<e.y?T*s.x:B*s.y)*k*.6;
 if(vdK==3){vdCol=mix(vdCol*vec3(.8,.79,.77),vdCol*vec3(.45,.43,.41),smoothstep(.5,.78,vdFbm(q*.12))*.42);vdCol=mix(vdCol,vdCol*.45,smoothstep(.66,.8,vdFbm(q*1.7+9.))*.3);vdRough=clamp(.62+.3*vdFbm(q*.6),.4,.95);}else vdCol=mix(vdCol,vec3(.072,.061,.045),smoothstep(.45,.85,big)*.35);}
else if(vdK==9){
 vec2 p=vdW.xz-vdD.zw;float r=length(p),k0=floor(r/vdD.x),n=max(6.,floor(6.2832*(k0+.5)*vdD.x/vdD.y));vec2 c=vec2((atan(p.y,p.x)/6.2832+.5)*n+mod(k0,2.)*.5,r/vdD.x),id=vec2(mod(floor(c.x),n),k0),w=vec2(6.2832*r/n,vdD.x),e=w*.5-abs(fract(c)-.5)*w;float d=min(e.x,e.y),h=vdHash(id+.37),far=smoothstep(.06,.24,px),b=mod(floor(k0/4.),3.);
 vec3 s=mix(vdCol,b<.5?vdCol*.93:b<1.5?vdB.rgb:vdC.rgb,.75);s*=mix(.78+.4*h,1.,far);vec2 t=(floor(vec2(h,vdHash(id+2.9))*5.)+.15+.7*fract(c))/5.;s*=1.+(textureGrad(grainT,t,gx*.7,gy*.7).r-.5)*1.1*(1.-far);
 float j=(1.-smoothstep(.004,.004+max(.005,px),d))*(1.-smoothstep(.03,.12,px)*.8);vdCol=mix(s,vec3(.11,.1,.085),j*.72)*(.9+.2*mid);vdGap=j*.045;vdRough=.8;}
else if(vdK==4){vdCol=mix(vdCol,vdB.rgb,smoothstep(.4,.8,big)*.4);float f=abs(fract(q.x/vdD.x)-.5)*vdD.x,k=1.-smoothstep(.018,.03,vdD.x*.5-f);vdBump=T*sign(fract(q.x/vdD.x)-.5)*k*.8*(1.-smoothstep(.02,.1,px));vdCol*=1.-.25*k*(1.-smoothstep(.02,.1,px));}
else if(vdK==5||vdK==6){vec2 p=q*(vdK==5?28.:1.4);vec2 i=floor(p);float d1=9.,d2=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=i+vec2(x,y);float h=vdHash(o+.5);vec2 v=o+vec2(h,vdHash(o+17.3))-p;float l=dot(v,v);if(l<d1){d2=d1;d1=l;id=h;}else d2=min(d2,l);}
 float e=sqrt(d2)-sqrt(d1),j=(1.-smoothstep(.04,.1,e))*(1.-smoothstep(.3,1.2,px*(vdK==5?28.:1.4)));vdCol=vdK==5?mix(mix(vdCol,vdD.x>.5?mix(vdCol,vdB.rgb,.5):vec3(.063,.44,.508),smoothstep(0.,.5,id)),vdB.rgb,smoothstep(.55,1.,id)):mix(vdCol,vdB.rgb,vdFbm(q*2.2));vdCol=mix(vdCol,vdC.rgb,j);}
else if(vdK==7){float up=clamp(vdNn.y*.5+.5,0.,1.)*mid;vdCol=mix(vdCol,vdB.rgb,smoothstep(.22,.6,up)*.85);vdRough=.32+.3*mid;}
else if(vdK==8){float g=vdNoise(vec2(q.x*4.,q.y*56.)+vdHash(floor(q*9.))*0.)*.6+vdNoise(vec2(q.x*9.,q.y*140.))*.4;vdCol=mix(vdCol,vdB.rgb,mix(smoothstep(.25,.75,g),.5,smoothstep(.004,.03,px)));}
}
diffuseColor.rgb=mix(vec3(dot(vdCol,vec3(.3,.6,.1))),vdCol,vdK==1?.84:.94);
if(vdK==3||vdK==9){vdRough=mix(vdRough,.85,.5);vdSoak(diffuseColor.rgb,vdGap);vdRough=vdDamp(vdRough);vdBump*=1.-.8*vdPud;if(rain>0.&&vdWetA>.05){vec2 r=vdRings(vdW.xz)*.95*max(vdPud,vdWetA*.3)*smoothstep(24.,8.,length(vViewPosition));vdBump+=vec3(r.x,0.,r.y);}}`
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
/** Behind some windows somebody is at home. `pal` holds the number of the window, so a whole window is lit or dark; shops at street level more often. */
const ROOMS = /* glsl */ `
float vdOn=0.;if(lamps>0.){float a=fract(vdId*.6180339),b=fract(vdId*.7548777+.31),c=fract(vdId*.5698403+.77);vdOn=step(a,vdW.y<4.6?.5:.36)*lamps;
if(vdOn>0.){vec2 q=vdBox(vdW,vdN);float f=.72+.28*vdNoise(vec2(q.x*7.+b*40.,q.y*.5))*smoothstep(.2,.7,c)+.12*vdFbm(q*1.6+b*9.);totalEmissiveRadiance+=(b>.94?vec3(.42,.6,1.)*.6:mix(vec3(1.,.6,.27),vec3(1.,.84,.6),b))*(.35+.75*c)*f*vdOn*.95;}}`
/** Window panes: see-through straight on, a mirror of the sky at a slant. */
function pane(color: string, base: number, rooms = false) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.04, metalness: 0.55, transparent: true, depthWrite: false, envMapIntensity: 1.25 })
  m.onBeforeCompile = (s) => { place(s, rooms ? 'attribute float pal;flat varying float vdId;' : '', rooms ? 'vdId=pal;' : ''); if (rooms) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vdId;').replace('#include <emissivemap_fragment>', ROOMS); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '{vec2 q=vdBox(vdW,vdN);vec2 c=floor(q/vec2(1.3,1.7));vec2 t=(vec2(vdHash(c+3.1),vdHash(c+8.7))-.5)*.035+(vec2(vdNoise(q*1.3),vdNoise(q*1.3+31.))-.5)*.03;vec3 b=normalize(vec3(vdN.z,0.,-vdN.x)+vec3(1e-4));normal=normalize(normal+(viewMatrix*vec4(b*t.x+vec3(0.,t.y,0.),0.)).xyz);}').replace('#include <opaque_fragment>', `{float c=1.-abs(dot(normalize(vViewPosition),normal));diffuseColor.a=mix(${base.toFixed(2)},1.,c*c*c);${rooms ? 'diffuseColor.a=max(diffuseColor.a,vdOn*.94);' : ''}}\n#include <opaque_fragment>`) }
  m.customProgramCacheKey = () => `pane${base}${rooms}`; return m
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
/** Red: wheel tracks, green: dust beside kerbs, blue: patches. Drawn from the lanes, so everything runs along the road. */
function wear(c: Pick<CityData, 'roads' | 'curbs'>) {
  const k = 2.4, cv = document.createElement('canvas'); cv.width = Math.round((BOUNDS.x1 - BOUNDS.x0) * k); cv.height = Math.round((BOUNDS.y1 - BOUNDS.y0) * k); const g = cv.getContext('2d')!, r = rng(23)
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'
  const path = (l: P2[], o: number) => { g.beginPath(); l.forEach((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (p[0] - ((b[1] - a[1]) / L) * o - BOUNDS.x0) * k, y = (BOUNDS.y1 - p[1] - ((b[0] - a[0]) / L) * o) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y) }); g.stroke() }
  for (const w of c.roads) for (let i = 0; i < w.lanes; i++) for (const s of [-0.85, 0.85]) for (const [t, a] of [[0.95, 70], [0.5, 90]]) { g.lineWidth = t * k; g.strokeStyle = `rgb(${a},0,0)`; path(w.l, (i + 0.5 - w.lanes / 2) * w.lw + s) }
  for (const l of c.curbs) for (const [t, a] of [[2.2, 60], [1.2, 80], [0.6, 80]]) { g.lineWidth = t * k; g.strokeStyle = `rgb(0,${a},0)`; path(l, 0) }
  for (const w of c.roads) for (let i = 0; i + 1 < w.l.length; i++) {
    const [a, b] = [w.l[i], w.l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 26 + r()); if (L < 6) continue
    for (let j = 0; j < n; j++) { const t = r() * L, o = (r() - 0.5) * (w.lanes * w.lw - 2), x = a[0] + ((b[0] - a[0]) * t - (b[1] - a[1]) * o) / L, y = a[1] + ((b[1] - a[1]) * t + (b[0] - a[0]) * o) / L; g.save(); g.translate((x - BOUNDS.x0) * k, (BOUNDS.y1 - y) * k); g.rotate(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.fillStyle = '#00f'; const u = (1.2 + r() * r() * 9) * k, v = (0.9 + r() * 1.3) * k; g.fillRect(-u / 2, -v / 2, u, v); g.restore() }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t
}
export function createMaterials(manager: THREE.LoadingManager, renderer: THREE.WebGLRenderer, palette: number[][], city: Pick<CityData, 'roads' | 'curbs'>) {
  const tl = new THREE.TextureLoader(manager), aniso = Math.min(12, renderer.capabilities.getMaxAnisotropy()), all: Record<string, THREE.Material> = {}
  const tex = (url: string, srgb: boolean, size = 1) => { const t = tl.load(url); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); return t }
  /** PBR set from public/textures; `size` is the real width of one tile in metres. */
  const pbr = (key: string, set: string, size: number, color: string, macro: number, bump = 1, grass = false, road = false, ground = road) => {
    const b = `textures/${set}`; all[key] = boxed(new THREE.MeshStandardMaterial({ map: tex(`${b}_diff.jpg`, true, size), normalMap: tex(`${b}_nor.jpg`, false, size), roughnessMap: tex(`${b}_arm.jpg`, false, size), color, normalScale: new THREE.Vector2(bump, bump) }), macro, grass, road, ground)
  }
  const none = new THREE.DataTexture(new Uint8Array([0, 128, 128, 0]), 1, 1); none.needsUpdate = true; shared.lampT.value = none; const sh = (shared.shadeT.value = tl.load('textures/map/shade.png')); sh.anisotropy = 4; const wr = (shared.wearT.value = wear(city)); wr.anisotropy = aniso
  pbr('walk', 'concrete_pavement_02', 2.4, '#dccba6', 0.35, 1, false, false, true); pbr('yard', 'concrete_pavement_02', 3, '#b9b2a4', 0.5, 1, false, false, true); pbr('foot', 'concrete_pavement_02', 2, '#efe4cb', 0.35, 1, false, false, true)
  pbr('cycle', 'worn_asphalt', 3, '#ffb0a0', 0.3, 1, false, false, true); pbr('lane', 'asphalt_02', 3.4, '#dcdad6', 0.5, 1, false, false, true); pbr('road', 'asphalt_02', 4, '#c4c4c6', 0.4, 1, false, true)
  pbr('soil', 'brown_mud_leaves_01', 1.8, '#c9b8a4', 0.4); pbr('grass', 'leafy_grass', 2.6, '#dfe6cf', 0.3, 1.4, true)
  pbr('roof0', 'clay_roof_tiles_02', 2.4, '#d9ab98', 0.5, 1.3); pbr('roof1', 'grey_roof_tiles_02', 2.4, '#b9b0a8', 0.5); pbr('roof2', 'asphalt_02', 5, '#cfcbc3', 0.6); pbr('roof3', 'clay_roof_tiles_02', 2.4, '#a5796c', 0.5, 1.3)
  const picture = (key: string, file: string, p: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ map: tex(`textures/map/${file}`, true), roughness: 0.5, ...p }); m.onBeforeCompile = (s) => { place(s); crisp(s) }; m.customProgramCacheKey = () => 'picture'; all[key] = m }
  picture('dial', 'dial_dark.png'); picture('dialW', 'dial_light.png'); picture('img:medallion.png', 'medallion.png', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  all.uber = shared_(palette, tex('textures/painted_plaster_wall_nor.jpg', false), tex('textures/grain.jpg', false))
  all.glass = pane('#6f8188', 0.34, true); all.pglass = pane('#a9c6cc', 0.28); (all.pglass as THREE.Material).side = THREE.DoubleSide
  all.water = liquid('#3f8fa6', 0.6); all.waterG = liquid('#7f9a8c', 0.42); all.foam = liquid('#ffffff', 0.75, true)
  return { all }
}
