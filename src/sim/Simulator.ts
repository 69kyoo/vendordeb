import * as THREE from 'three'
import { N8AOPass } from 'n8ao'
import { SHOTS } from '../data-audio'
import { Ambience } from './audio'
import { Arrival, ARRIVAL, Vigil } from './cinema'
import { Body } from './body'
import { Car, COAST } from './car'
import { CarModel, Chase } from './world/car'
import { BOUNDS } from './bounds'
import { addSolids, CollisionWorld } from './collision'
import { inPolygon, segDist, smoothLine } from './geo'
import { Game, landmarks, loadProgress, type GameEvent, type GameView, type Landmark } from './game'
import { Gates } from './gates'
import { Gps, Navigator } from './gps'
import { Interactions } from './interact'
import { GroundMask } from './mask'
import { createMaterials, lampLit, shared } from './materials'
import { Player, RADIUS } from './player'
import { BODY_LAYER, bodyLight, patchShadows } from './shadow'
import { Air } from './air'
import { lampMap } from './lamplight'
import { Rain } from './rain'
import { Mirror, MIRROR_LAYER } from './mirror'
import { Horizon, openWalls } from './occlusion'
import type { Look } from './post'
import { SUN_DEPTH, SunShadow } from './sunshadow'
import { Pace, patchTone, Temporal } from './temporal'
import { aimSun, applySky, createSky, daybreak, overcast, SKIES, type Sky, skyOf, SUN } from './sky'
import { Trainer } from './trainer'
import type { Bench } from './trainer-types'
import { Storm } from './weather'
import { createTiles, tilesEnabled } from './tiles'
import { churchWorld } from './world/church'
import { buildFountain } from './world/fountain'
import { openMap, TownMap } from './world/map'
import { Birds } from './world/birds'
import { Vegetation } from './world/vegetation'
import type { Card, CityData, P2, Prompt, Settings, Status } from './types'

export interface Hooks { progress(p: number, label: string): void; lock(locked: boolean): void; place(name: string): void; status(s: Status): void; prompt(p: Prompt | null): void; card(c: Card | null): void; game(v: GameView): void; event(e: GameEvent | { type: 'slide' | 'vault' | 'rise' | 'dive' | 'enter' }): void; edge(on: boolean): void; fps(v: number): void; credit(text: string): void }
/** On the axis of the main portal, 50 m out, looking at the church. */
export const START: P2 = churchWorld(1.5, 50), START_YAW = Math.atan2(0.347, 0.938), START_PITCH = 0.17
/** `share` of the picture's width and height that is really drawn; the rest comes from the last frames. */
const PROFILE = { low: { ratio: 0.8, shadow: 2048, half: 95, share: 1 }, medium: { ratio: 1, shadow: 4096, half: 140, share: 0.6 }, high: { ratio: 1.25, shadow: 8192, half: 190, share: 0.7 } }
/** Where the trainer times the picture: a place, a direction and a tilt. */
const BENCH: [string, P2, number, number][] = [['Nagytemplom', START, START_YAW, 0.1], ['Piac utca, észak', [35, -120], 0.17, 0.02], ['Piac utca, dél', [30, -20], Math.PI + 0.17, 0.02], ['Hatvan utca', [-120, 5], -1.2, 0.02], ['Csapó utca', [60, -70], -1.3, 0.02], ['Kossuth utca', [215, -255], 1.3, 0]]
const frame = () => new Promise<void>((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r() }) })

export class Simulator {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(66, 1, 0.08, 4000); readonly audio = new Ambience(); body?: Body; actions?: Interactions
  readonly renderer: THREE.WebGLRenderer; readonly world = new CollisionWorld(); player!: Player; game!: Game; trainer!: Trainer; readonly gates = new Gates()
  private temporal?: Temporal; private ao?: any; private sun = new THREE.DirectionalLight('#fff0d8', 3.7); private shadow!: SunShadow; private shadowAt = new THREE.Vector3(1e9, 0, 0)
  private city!: CityData; private mask!: GroundMask; private town!: TownMap; private horizon!: Horizon; private veg!: Vegetation; private birds!: Birds; private updates: ((t: number) => void)[] = []; private raf = 0; private last = 0; private time = 0
  private intro?: { fly: Arrival; done: () => void }; private demo?: Vigil; /** How far day has broken since the menu, 0..1. */ private dawn = 1; private dawning = 0; private ro: ResizeObserver; private disposed = false; private acc = 0; private frames = 0; private me = bodyLight(); private sent = ''; private spot = ''; private spotFor = 0; private shown = ''; private promptId = ''; private wide = 66; private slow = 0; private scale = 1; private placeT = 0; private cleanup: (() => void)[] = []
  constructor(private host: HTMLElement, private settings: Settings, private hooks: Hooks) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: settings.quality === 'low', powerPreference: 'high-performance' }))
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; patchShadows(); patchTone(); this.shadow = new SunShadow(this.sun, r, this.scene, (part) => this.town?.cast(part)); this.camera.layers.enable(BODY_LAYER); r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 0.95; r.info.autoReset = false
    host.appendChild(r.domElement); this.scene.fog = new THREE.FogExp2('#b9c9d8', 0.00125); this.scene.environmentIntensity = 1.35
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host)
    const lock = () => { if (this.locked()) this.drag = false; this.changed() }, esc = (e: KeyboardEvent) => { if (this.intro && !e.repeat) this.skipIntro(); if (e.code === 'Escape' && this.drag) this.setDrag(false) }
    const use = (e: KeyboardEvent) => { if (this.demo || this.intro) return; if (!e.repeat && this.active() && this.player?.enabled && this.player.action(e.code) === 'interact') this.interact(); if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && this.active() && !this.player?.action('KeyG')) { this.limpKey = true; this.tumble(false) } if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && this.active() && this.player?.enabled && !this.player.action('KeyV')) { if (this.driving) this.chase.cycle(); else this.trainer.cycle() } }, let_go = (e: KeyboardEvent) => { if (e.code === 'KeyG') this.limpKey = false }, hide = () => this.audio.hidden(document.hidden || this.resting)
    const fail = (e: ErrorEvent | PromiseRejectionEvent) => { this.faults.push(`${new Date().toLocaleTimeString('hu')} ${'reason' in e ? String((e.reason as Error)?.message ?? e.reason) : `${e.message} (${e.filename.split('/').pop()}:${e.lineno})`}`); if (this.faults.length > 8) this.faults.shift() }; window.addEventListener('error', fail); window.addEventListener('unhandledrejection', fail); this.cleanup.push(() => { window.removeEventListener('error', fail); window.removeEventListener('unhandledrejection', fail) })
    document.addEventListener('pointerlockchange', lock); window.addEventListener('keydown', esc); window.addEventListener('keydown', use); window.addEventListener('keyup', let_go); document.addEventListener('visibilitychange', hide); const skip = () => this.skipIntro(); host.addEventListener('pointerdown', skip); this.cleanup.push(() => host.removeEventListener('pointerdown', skip))
    this.cleanup.push(() => { document.removeEventListener('pointerlockchange', lock); window.removeEventListener('keydown', esc); window.removeEventListener('keydown', use); window.removeEventListener('keyup', let_go); document.removeEventListener('visibilitychange', hide) })
  }
  locked = () => document.pointerLockElement === this.host
  /** Fallback where the browser refuses pointer lock (embedded views): look around by dragging. */
  private drag = false
  active = () => this.locked() || this.drag
  setDrag(on: boolean) { this.drag = on; this.host.style.cursor = on ? 'grab' : ''; this.changed() }
  private changed() { if (!this.active()) { this.player?.release(); this.limpKey = false } if (this.player?.enabled) this.audio.pause(!this.active()); this.hooks.lock(this.active()) }
  car!: Car; private wagon?: CarModel; private chase!: Chase; driving = false
  /** Where the car waits: on the square, a few steps from the starting point, pointing at the open street. */
  private park() { this.car.place(...this.lot); this.world.movers = this.car.rings() }
  private lot: [P2, number] = [[0, 0], 0]
  private findLot() { const f = (u: number, d: number) => churchWorld(u, d), open = ([x, y]: P2, a: number) => Array.from({ length: 12 }, (_, i) => i * 2 + 2).every((k) => this.car.fits([x - Math.sin(a) * k, y + Math.cos(a) * k], a)); for (const [u, d] of [[-5, 41], [-6.5, 42], [-8, 43], [-7, 45], [-9, 40], [11, 43], [12, 46], [-8, 50], [12, 52]] as const) for (const t of [2.5, 2.2, 2.8, 1.9, -2.5, Math.PI, 1.5, 1.2, 0.8, 0.5, -0.5]) if (open(f(u, d), START_YAW + t) && this.city.tracks.every((l) => l.every((p, i) => !i || segDist(...f(u, d), l[i - 1], p)[0] > 3.2)) && this.car.fits(f(u, d), START_YAW + t)) { this.lot = [f(u, d), START_YAW + t]; return } const p = this.world.nearestFree(START, 2.6); this.lot = [p ?? START, START_YAW] }
  private faults: string[] = []
  /** Trainer: the car comes to the player, or the player sits down in it. */
  fetchCar(sit: boolean) {
    if (this.driving) return sit; const P = this.player, W = this.world, movers = W.movers; W.movers = []; let to: [P2, number] | undefined; const near = this.car.distance(P.pos) < 1.35
    for (const d of [5, 4, 6.5, 8, 10, 13]) for (let i = 0; i < 16 && !to; i++) { const a = P.yaw + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 8), p: P2 = [P.pos[0] - Math.sin(a) * d, P.pos[1] + Math.cos(a) * d]; if (W.inBuilding(...p)) continue; for (const t of [Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4]) if (this.car.fits(p, P.yaw + t)) { to = [p, P.yaw + t]; break } }
    if (to && !(sit && near)) this.car.place(...to); W.movers = to ? this.car.rings() : movers; if (!to && !(sit && near)) return false; if (sit) { P.standUp(); this.board() } this.redraw(); return true
  }
  /** The body goes limp: from a key, after a deep fall, or thrown out of the car. */
  private fall(to: THREE.Vector3, whirl: number) {
    const P = this.player, W = this.world, movers = W.movers; if (!this.body) return; W.movers = []; const d = this.body.collapse(W); W.movers = movers; P.drop(); d.car = this.car; d.launch(to, whirl, 0.35); if (to.length() < 1.5) d.buckle(Math.random() * 7); this.hooks.card(null)
  }
  tumble(thrown: boolean) {
    const P = this.player, s = Math.sin(P.yaw), c = Math.cos(P.yaw); if (!this.body || this.demo || this.intro || this.driving || !P.enabled || P.frozen || P.cheat.fly || P.limp || P.rise > 0 || P.sit > 0.05 || P.gait === 'vault') return false
    if (thrown) this.fall(new THREE.Vector3(-s * 9, 8, -c * 9), 0.5); else this.fall(new THREE.Vector3(P.vel.x, P.vz, -P.vel.y), 0.45); return true
  }
  private limpKey = false; private thud = 0; /** Speed of a landing or a crash that the body does not survive on its feet. */ private smash?: { land?: number; car?: number }
  /** Before the player moves: the fallen body, and the falls that the last frame caused. */
  private limp(dt: number) {
    const P = this.player, d = this.body?.doll; this.thud -= dt; if (this.smash?.car && this.driving) { const c = this.car, u = this.smash.car, s = Math.sin(c.yaw), k = Math.cos(c.yaw); this.alight(false); P.place(c.at(0.9, 0), c.yaw, -0.12); P.feet = P.level = c.level + 0.4; this.body!.update(P, 0); this.fall(new THREE.Vector3(-s * u * 0.6, 1.4, -k * u * 0.6), 0.35); this.smash = undefined; return } this.smash = undefined
    if (!P.limp || !d || dt <= 0) return; if (P.cheat.fly) { P.limp = false; return } const W = this.world, movers = W.movers; W.movers = []; d.wet = shared.wet.value; d.update(dt, 11 * P.cheat.gravity); W.movers = movers
    const m = d.middle, p: P2 = [m.x, -m.z]; P.lie(p, Math.max(this.ground(...p), m.y - 0.9)); if (d.hit > 1.6 && this.thud <= 0) { this.thud = 0.16; this.audio.land(this.mask.at(...p), Math.min(6, d.hit)) } if (d.done && !this.limpKey) P.getUp()
  }
  motor(m: { power: number; grip: number; nitro: boolean }) { this.car.cheat = { power: m.power, grip: m.grip, nitro: m.nitro } }
  private race = () => this.game.mode === 'count' || this.game.mode === 'run'
  private byCar() { const P = this.player; return !P.cheat.fly && !P.seat && !this.race() && P.grounded && this.car.distance(P.pos) < 1.35 }
  board() { const P = this.player; this.driving = true; this.world.movers = []; P.vel.set(0, 0); P.place(this.car.pos, this.car.yaw, -0.1); P.riding = true; P.idle = 9; this.chase.reset(); this.wagon?.layers(true); this.me.size(3); this.hooks.card(null); this.promptId = '?'; this.redraw() }
  /** Out of the car; `walk`: stand beside the door. Something else has moved the player already otherwise. */
  alight(walk = true) {
    if (!this.driving) return; const c = this.car, P = this.player; this.driving = false; P.riding = false; c.u = c.w = c.spin = 0; c.boosting = c.braking = false; this.world.movers = c.rings(); this.wagon?.layers(false); this.me.size(1.7); this.audio.engine(false); this.promptId = '?'
    if (walk) { const p = ([[0.1, 1.55], [0.1, -1.55], [-2.95, 0], [2.95, 0]] as P2[]).map(([f, l]) => c.at(f, l)).find((q) => this.world.free(...q, RADIUS)) ?? this.world.nearestFree(c.pos, RADIUS) ?? START; P.place(p, c.yaw, 0) } this.body?.snap(); this.redraw()
  }
  /** Before the player moves: the pedals, and the player goes where the car goes. */
  private drive(dt: number) {
    const P = this.player, c = this.car; if (this.driving && P.cheat.fly) this.alight(false)
    if (this.driving) {
      const on = (a: 'forward' | 'back' | 'left' | 'right' | 'jump' | 'sprint') => +(P.enabled && this.active() && P.down(a)); c.wet = shared.wet.value; const gas = (this.gas = on('forward')); c.update({ gas, brake: on('back'), steer: on('left') - on('right'), hand: !!on('jump'), nitro: !!on('sprint') }, dt)
      P.pos = [...c.pos]; P.feet = c.level; P.vel.set(0, 0); this.audio.engine(!this.resting, c.revs, gas, c.speed, c.slip, c.boosting)
    } else if (c.speed) c.update(COAST, dt)
  }
  /** E key: does what the prompt on screen offers. */
  interact() { const p = this.player; if (p.cheat.fly || p.limp || p.rise > 0) return; if (this.driving) { if (this.car.speed < 2.5) this.alight(); return } if (this.byCar()) { this.board(); return } if (p.seat) { p.standUp(); return } const t = this.actions?.find(p.pos, p.yaw) && this.actions.current; if (!t) return; const c = t.run(); this.hooks.card(c ?? null) }
  /** Back to the starting point without loading the city again. */
  restart() { if (this.game.mode !== 'free') this.game.leave(); this.home() }
  /** Puts the player on the start line of a timed run and begins the countdown. */
  startRun(id: string) {
    this.stopDemo(); this.breakDay(1.6); const r = this.game.start(id); if (!r) return; const [a, b] = r.points; this.home(); this.player.place(a, Math.atan2(a[0] - b[0], b[1] - a[1]), 0.02); this.player.frozen = true
  }
  leaveRun() { this.player.frozen = false; this.game.leave() }
  /** What the radar and the on-screen marker need, read once per frame. */
  view() { const P = this.player; return { x: P.pos[0], y: P.pos[1], yaw: P.yaw, speed: this.driving ? this.car.speed : P.speed, car: this.driving ? this.car : undefined, parked: this.driving || !this.car ? undefined : this.car.pos, time: this.game.time, target: this.game.target(P.pos), waypoint: this.game.waypoint, way: this.nav.line, left: this.nav.left } }
  /** Screen position of a map point, 0..1. */
  project(x: number, y: number, h: number) { const v = this.pv.set(x, h, -y).project(this.camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind: v.z > 1 } }
  private pv = new THREE.Vector3(); get map() { return this.city } get places(): Landmark[] { return this.game.places }
  private gps!: Gps; private nav!: Navigator
  /** Marks a point of the map and plans the walk there; without arguments it removes the mark. */
  mark(x?: number, y?: number, name = '') {
    if (x === undefined || y === undefined) this.game.mark(); else { const l = this.gps.route(this.player.pos, [x, y]), [ex, ey] = l[l.length - 1]; this.game.mark({ x, y, name: name || this.placeName(x, y), ex, ey }) } this.guide()
  }
  private guide() { const w = this.game.waypoint, busy = this.game.mode === 'count' || this.game.mode === 'run'; this.nav.update(this.player.pos, w && !busy ? [w.x, w.y] : undefined) }
  private home() { this.alight(false); this.park(); this.player.frozen = false; this.player.reset(); this.player.place(START, START_YAW, START_PITCH); this.moved() }
  /** After a jump to another part of the map. */
  moved() { this.alight(false); this.veg.update(this.camera.position); this.town.update(this.camera.position); this.redraw(); this.shown = this.spot = this.promptId = this.sent = ''; this.placeT = 1; this.hooks.card(null); this.hooks.prompt(null) }
  /** The city's shadow is drawn again with the next frame. */ redraw() { this.shadowAt.set(1e9, 0, 0); this.temporal?.cut() }
  private dome!: THREE.Mesh; /** Always in the scene, so that nightfall needs no new shaders. */ private hemi = new THREE.HemisphereLight('#4f7dff', '#26304a', 0)
  /** Time of day and haze, for the trainer. */
  sky(k: Sky, fog: number) { k = overcast(k, shared.rain.value, this.cover)
    const moved = Math.abs(this.sunAt[0] - k.az) + Math.abs(this.sunAt[1] - k.el) > 0.01; this.sunAt = [k.az, k.el]; aimSun(k.az, k.el); applySky(this.dome, k); this.sun.color.set(k.color); this.sun.intensity = k.sun; this.scene.environmentIntensity = k.env; this.renderer.toneMappingExposure = this.base.exposure = k.exposure; this.base.hemi = k.hemi; this.base.gain = k.gain; shared.glow.value = k.glow; shared.flood.value = k.flood; shared.lamps.value = k.lamps; this.hemi.intensity = k.hemi
    const f = this.scene.fog as THREE.FogExp2; f.color.set(k.fog); f.density = k.density * fog; this.look.mist = k.mist * fog; this.look.haze.set(k.fog).multiplyScalar(0.07 * k.env); const G = this.look.grade!; for (const [c, h] of [[G.lo, k.lo], [G.hi, k.hi]] as const) c.set(h).convertLinearToSRGB(); G.contrast = k.contrast; G.rich = k.rich
    if (this.air) { this.air.light.set(k.fog).multiplyScalar(0.55 * k.env + 0.25 * k.hemi).add(this.pour0.set(k.color).multiplyScalar(0.11 * k.sun)).add(this.pour0.set('#ffb060').multiplyScalar(0.07 * k.lamps)); const L = this.air.light; L.lerp(this.pour0.setScalar(L.r * 0.3 + L.g * 0.6 + L.b * 0.1), 0.6); this.rainfall!.tint.set(k.fog).convertLinearToSRGB().lerp(this.pour0.set('#ffffff'), 0.32).multiplyScalar(0.55 + 0.45 * Math.min(1, k.env * 1.4)).lerp(this.pour0.set('#b89f80').convertLinearToSRGB(), 0.4 * k.lamps) } if (moved) { if (this.trainer?.state.flow) this.creep = true; else this.redraw() }
  }
  /** The sun moves on slowly: the shadow is renewed in the background, not at once. */ private creep = false; private base = { exposure: 1, hemi: 0, gain: 1 }; private lit = new THREE.Vector3()
  private air?: Air; private rainfall?: Rain; private pour0 = new THREE.Color(); private rainTo = 0; private cover = 0; private coverTo = 0; private blow = 1; private storm = new Storm((d, near) => this.audio.thunder(d, near)); private wind: [number, number] = [1.1, 0.5]; private gas = 0
  /** Falling rain, for the trainer. Clouds, drops and puddles come and go within a few seconds. */ pour(k: number) { this.rainTo = k }
  weather(clouds: number, wind: number) { this.coverTo = clouds; this.blow = wind }
  bolt() { this.storm.bolt() }
  private shower(dt: number) {
    const r = shared.rain, s = dt / 3.5, to = (a: number, b: number) => (Math.abs(b - a) <= s ? b : a + Math.sign(b - a) * s); if (r.value !== this.rainTo || this.cover !== this.coverTo) { r.value = to(r.value, this.rainTo); this.cover = to(this.cover, this.coverTo); this.day(this.dawn); this.rain() }
    shared.gust.value += (0.25 + 0.75 * this.blow - shared.gust.value) * (1 - Math.exp(-dt)); this.audio.gale = this.blow; let f = this.storm.update(dt, this.trainer.state.storm); if (f && this.still()) f = 0; const B = this.base; this.renderer.toneMappingExposure = B.exposure * (1 + 0.35 * f); this.hemi.intensity = B.hemi + 1.5 * f; (this.dome.material as THREE.ShaderMaterial).uniforms.gain.value = B.gain * (1 + 1.6 * f); if (!this.resting) this.audio.rain(r.value)
  }
  /** Wet ground, for the trainer. */ rain(k = this.damp) { this.damp = k; const w = Math.max(k, Math.min(1, shared.rain.value * 3) * (0.85 + 0.35 * shared.rain.value)); shared.wet.value = this.settings.quality === 'low' ? w * 0.8 : w } private damp = 1 // without the mirror large wet areas would only look like pale fog
  /** Texels of the sun's shadow per metre. */ private grain = 20; private turn = 0
  private mirror?: Mirror; private look: Look = { mist: 0, steps: 0, sun: this.sun, dir: SUN, haze: new THREE.Color(), blur: 0, bloom: 0, grade: { lo: new THREE.Color(), hi: new THREE.Color(), contrast: 0, rich: 1 } }
  private sunAt = [SKIES.golden.az, SKIES.golden.el]
  /** Ends the menu's blue hour within the given seconds. */
  private breakDay(s: number) { if (this.dawn < 1) { if (s > 0) this.dawning = 1 / s; else this.day(1) } }
  private day(k: number) { const T = this.trainer.state; this.dawn = k; if (k >= 1) this.dawning = 0; const S = skyOf(T); this.sky(k >= 1 ? S : daybreak(S, k), T.fog) }
  /** What the trainer switches on and off. Shadows are faded instead of removed, so no shader has to be compiled again. */
  layer(k: 'houses' | 'trees' | 'birds' | 'shadows' | 'detail', on: boolean) {
    if (k === 'houses') { this.town.houses.visible = on; this.veg.refresh() } else if (k === 'trees') this.veg.group.visible = on; else if (k === 'birds') this.birds.group.visible = on; else if (k === 'shadows') this.sun.shadow.intensity = this.me.light.shadow.intensity = +on; else { this.town.full = on; this.town.refresh() } this.redraw()
  }
  /** The current picture without the HUD. */
  async picture() {
    this.render(0); const b = await new Promise<Blob | null>((r) => this.renderer.domElement.toBlob(r, 'image/png')); if (!b) throw new Error('A kép nem készült el.')
    const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `vendordeb-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000)
  }
  /** Loads everything and reports real progress: finished downloads plus finished build steps. */
  async load() {
    const mgr = new THREE.LoadingManager(), files = { done: 0, total: 1 }, STEPS = tilesEnabled() ? 26 : 25; let step = 0, shaders = 0, label = 'Térképadatok letöltése', best = 0
    const report = () => { best = Math.max(best, (0.35 * files.done) / Math.max(files.total, 60) + (0.3 * step) / STEPS + 0.35 * shaders); this.hooks.progress(Math.min(0.995, best), label) }
    const next = async (l: string) => { step++; label = l; report(); await frame(); if (this.disposed) throw new Error('disposed') }
    const errors: string[] = []; mgr.onProgress = (_, d, t) => { files.done = d; files.total = t; report() }; mgr.onError = (u) => errors.push(u)
    const texturesReady = new Promise<void>((r) => (mgr.onLoad = () => r()))
    const get = async (u: string) => { mgr.itemStart(u); try { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.arrayBuffer() } finally { mgr.itemEnd(u) } }
    mgr.itemStart('scene'); report(); for (const n of Object.keys(SHOTS)) get(`audio/${n}.mp3`).catch(() => {}) // decoded after the first click, from the browser's cache
    const [cb, mb, wb] = await Promise.all([get('data/city.json'), get('data/map.vdm'), get('data/occluders.bin')]); this.horizon = new Horizon(openWalls(wb))
    const c = (this.city = JSON.parse(new TextDecoder().decode(cb)) as CityData); c.tracks = c.tracks.map(smoothLine)
    await next('Anyagok és fények előkészítése'); const map = await openMap(mb), M = createMaterials(mgr, this.renderer, map.head.palette, c).all; const sky = await createSky(mgr, this.renderer, this.scene); this.dome = sky.sky; shared.glow.value = shared.flood.value = 0; this.cleanup.push(sky.dispose); this.updates.push(() => sky.sky.position.copy(this.camera.position))
    this.mask = new GroundMask(c)
    const disc = (r: number, color: string, y: number) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ color, roughness: 1 })); o.rotation.x = -Math.PI / 2; o.position.y = y; this.scene.add(o) }; disc(2500, '#8b8f7c', -0.35); disc(640, '#7d7a66', -0.14)
    const town = (this.town = new TownMap(map, M, this.horizon)), T = ['Burkolatok és sínek', 'Házak', 'Nagytemplom', 'Szobrok és szökőkút']; for (const k of town.build()) await next(`${T[Math.min(3, Math.floor(k * 4))]} betöltése`); this.scene.add(town.group)
    const fountain = buildFountain(c); this.scene.add(fountain.mesh); this.updates.push(fountain.update)
    this.veg = new Vegetation(c, this.mask, this.settings.quality, this.horizon); this.scene.add(this.veg.group); for (const _ of this.veg.generate(this.settings.quality)) await next('Fák ültetése'); await this.veg.flatten(this.renderer)
    this.birds = new Birds(); this.scene.add(this.birds.group)
    await next('A sétáló alakja'); this.body = await Body.load(mgr, this.ground); this.scene.add(this.body.group); this.wagon = await CarModel.load(mgr); this.scene.add(this.wagon.group)
    // collision
    const W = this.world; for (const b of c.buildings) { W.addPolygon(b.base ?? b.p); b.holes?.forEach((h) => W.addPolygon(h)); W.addFootprint(b.base ?? b.p, b.holes) } W.addPolygon(c.church); W.addFootprint(c.church); fountain.walls.forEach((w) => W.addPolygon(w.p, w.top)); fountain.lines.forEach(({ l, top }) => l.slice(1).forEach((q, i) => W.addSegment(l[i], q, top))); addSolids(W, town.solids); c.beds.forEach((b) => W.addBarrier(b, 0.8, true))
    for (const [set, h] of [[c.fences, 1.4], [c.hedges, 1.12]] as const) for (const l of set) for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) < 90) W.addBarrier([l[i], l[i + 1]], h)
    for (const [x, y, a] of c.furniture.bench) { const u = [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2)], w = [Math.sin(a + Math.PI / 2), -Math.cos(a + Math.PI / 2)]; W.addPolygon([[-0.9, -0.2], [0.9, -0.2], [0.9, 0.3], [-0.9, 0.3]].map(([k, o]) => [x + u[0] * k + w[0] * o, y + u[1] * k + w[1] * o] as P2), 0.47) }
    for (const s of this.veg.trunks) W.addDisc(s.x, s.y, s.r); for (const u of [2.65, 7.85, 13.15, 15.72, 21.9]) for (const k of [-1, 1]) W.addDisc(...churchWorld(k * u, 0.1), 1)
    W.bounds = { ...BOUNDS }; this.car = new Car(W, this.ground); this.car.onHit = (v) => { this.audio.crash(v); if (v > 15 && this.driving && this.trainer.state.ragdoll) this.smash = { car: Math.abs(this.car.u) } }; this.chase = new Chase(W, this.ground); this.findLot(); this.park(); this.nav = new Navigator((this.gps = new Gps(c)))
    this.player = new Player(this.camera, W, this.ground, () => this.settings, this.active, (e) => this.locked() || (this.drag && (e.buttons & 1) === 1 && e.target instanceof HTMLCanvasElement)); this.player.onStep = (g, l) => this.demo || this.audio.step(this.mask.at(...this.player.pos), g, l); this.player.onLand = (v) => { if (this.demo) return; this.audio.land(this.mask.at(...this.player.pos), v); if (v > 9 && this.trainer.state.ragdoll) this.smash = { land: v } }; this.player.onJump = () => this.demo || this.audio.jump(this.mask.at(...this.player.pos)); this.player.place(START, START_YAW, START_PITCH)
    this.game = new Game(landmarks(c, churchWorld(0, 6)), loadProgress(), this.hooks.game, (e) => { if (e.type === 'go') this.player.frozen = false; this.hooks.event(e) }); this.hooks.game(this.game.view()); this.player.onSlide = (on) => { if (on && !this.demo) this.hooks.event({ type: 'slide' }) }; this.player.onVault = () => { if (this.demo) return; this.audio.jump(this.mask.at(...this.player.pos)); this.hooks.event({ type: 'vault' }) }; this.scene.add(this.gates.group)
    shared.rain.value = 0; shared.lampT.value = lampMap(town.lamps, openWalls(wb)); this.air = new Air(c, town.lamps, this.ground, (x, y) => !W.inBuilding(x, y)); this.rainfall = new Rain(); for (const g of [this.veg.group, this.wagon?.group, this.body?.group]) g?.traverse((o) => { const m = (o as THREE.Mesh).material; for (const q of Array.isArray(m) ? m : m ? [m] : []) lampLit(q) }); this.look.air = this.air
    this.trainer = new Trainer({ player: this.player, game: this.game, world: W, ground: this.ground, scene: this.scene, church: c.church, stage: this })
    this.actions = new Interactions(c, churchWorld(0, 6), (x, y, yaw) => this.player.sitOn({ x, y, yaw })); this.sun.castShadow = true; this.sun.shadow.autoUpdate = false; this.sun.shadow.camera.layers.set(0); this.sun.shadow.camera.layers.enable(2); this.sun.shadow.normalBias = 0.06; for (const l of [this.hemi, this.sun, this.me.light]) l.layers.enable(MIRROR_LAYER); this.dome.layers.enable(MIRROR_LAYER); this.day(1); this.scene.add(this.hemi, this.sun, this.sun.target, this.me.light, this.me.light.target)
    if (tilesEnabled()) try { await next('3D Tiles réteg csatlakoztatása'); const t = await createTiles(this.camera, this.renderer); this.scene.add(t.group); town.houses.visible = false; this.updates.push(t.update); const ct = setInterval(() => this.hooks.credit(t.attribution()), 2000); this.cleanup.push(() => clearInterval(ct)); this.cleanup.push(t.dispose) } catch (e) { console.warn('A 3D Tiles réteg nem érhető el, marad a saját rekonstrukció.', e) }
    await next('Textúrák betöltése'); mgr.itemEnd('scene'); await texturesReady; if (errors.length) console.warn('Hiányzó fájlok:', errors)
    await next('Árnyalók fordítása'); this.applyQuality(); this.resize(); this.tick(0)
    // compile for the render target that is really used, otherwise every shader would be built twice
    const R = this.renderer; R.setRenderTarget(this.ao?.beautyRenderTarget ?? null); const ready = R.compileAsync(this.scene, this.camera); R.setRenderTarget(null)
    const watch = setInterval(() => { const l = R.info.programs ?? []; shaders = l.length ? l.filter((q: any) => q.isReady()).length / l.length : 0; report() }, 120)
    try { await ready } finally { clearInterval(watch) } shaders = 1; report()
    // upload textures in small groups so the first seconds of walking do not stutter
    const tex = new Set<THREE.Texture>(); for (const m of [...Object.values(M), ...this.body.materials, ...this.wagon.materials]) for (const v of Object.values(m)) if (v instanceof THREE.Texture) tex.add(v); let i = 0; for (const t of tex) { this.renderer.initTexture(t); if (++i % 8 === 0) await frame() }
    await next('Első képkocka'); await this.warm(false); this.hooks.progress(1, 'Kész')
  }
  /** Draws everything once, also what is far away or behind the viewer, so nothing is left to upload or compile during play. */
  private async warm(compile = true) {
    const R = this.renderer; if (compile) { R.setRenderTarget(this.ao?.beautyRenderTarget ?? null); const ready = R.compileAsync(this.scene, this.camera); R.setRenderTarget(null); await ready; if (this.disposed) return }
    const culled: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [], full = this.town.full; this.tick(0); this.town.full = true; this.town.refresh(); this.town.update(this.camera.position)
    this.scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false } if (!o.visible && !(o as THREE.Light).isLight) { hidden.push(o); o.visible = true } })
    this.air!.all = this.rainfall!.all = true; this.draw(0); this.air!.all = this.rainfall!.all = false
    culled.forEach((o) => { o.frustumCulled = true }); hidden.forEach((o) => { o.visible = false }); this.town.full = full; this.town.refresh(); this.redraw(); this.render(0)
  }
  /** Settles when the loaded game can start without a hitch; a change of quality in the menu starts it anew. */
  ready: Promise<void> = Promise.resolve()
  private resting = true; private opened = false
  /** From the menu into the city. Must be called from a click, the sound starts here; `start` then sets the picture going. */
  wake() {
    this.resting = false; this.audio.start(); if (!this.opened) { this.opened = true; this.audio.open(this.city, [-18.3, -62]) } this.audio.pause(false)
  }
  /** Back to the menu: the city stays loaded and silent, the game plays itself in the background, and the next visit starts afresh. */
  rest() {
    this.resting = true; cancelAnimationFrame(this.raf); this.raf = 0; this.player.enabled = false; this.audio.hidden(true); const I = this.intro; this.intro = undefined; I?.done()
    if (this.walk) { this.game.walked(this.walk); this.walk = 0 } this.game.leave(); this.game.waypoint = undefined; this.trainer.clear(); this.home(); this.guide(); this.walked = 0; this.setDrag(false); this.showcase()
  }
  /** The live picture behind the menu, at blue hour. With reduced motion it is a still view of the square. */
  showcase() {
    this.day(0); this.dawning = 0; if (!this.still()) { this.demo = new Vigil(this.player, this.ground, START, START_YAW); this.body?.snap(); this.redraw() } this.start()
  }
  private still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  private stopDemo() { if (!this.demo) return; this.demo = undefined; this.player.release(); this.player.enabled = false }
  /** Church terrace steps, otherwise street level. */
  private ground = (x: number, y: number) => {
    if (Math.abs(x + 15) < 45 && Math.abs(y - 75) < 45) { const p = this.city.church; let d = Infinity; for (let i = 0; i < p.length; i++) d = Math.min(d, segDist(x, y, p[i], p[(i + 1) % p.length])[0]); if (d < 2.7) return 0.6; if (d < 3.9) return 0.6 - Math.ceil((d - 2.7) / 0.4) * 0.15 }
    return this.mask.at(x, y) === 'road' ? -0.1 : 0
  }
  setSettings(s: Settings) { const q = s.quality !== this.settings.quality; this.settings = { ...s }; this.audio.setVolume(s.volume); if (q && this.player) { this.scale = 1; this.applyQuality(); this.resize(); if (this.resting) this.ready = this.ready.then(() => this.warm()).catch((e) => console.warn(e)) } }
  private applyQuality() { this.rain()
    this.town.quality(this.settings.quality)
    const q = this.settings.quality, P = PROFILE[q], s = this.sun.shadow, max = Math.min(P.shadow, this.renderer.capabilities.maxTextureSize); s.mapSize.set(max, max); this.shadow.resize()
    const c = s.camera; c.left = c.bottom = -P.half; c.right = c.top = P.half; c.near = 10; c.far = 10 + SUN_DEPTH; s.bias = -0.2 / SUN_DEPTH; this.grain = Math.round(max / (2 * P.half)); c.updateProjectionMatrix(); this.shadowAt.set(1e9, 0, 0)
    this.temporal?.dispose(); this.temporal = undefined; this.mirror?.dispose(); this.mirror = undefined; this.ao = undefined; shared.fine.value = PROFILE[q].share; this.pace.reset(); this.veg.quality(q); this.air!.share = this.rainfall!.share = q === 'high' ? 1 : q === 'medium' ? 0.6 : 0.35
    if (q !== 'low') {
      const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1; this.ao = new N8AOPass(this.scene, this.camera, w, h); const a = this.ao.configuration; a.aoRadius = 1.6; a.distanceFalloff = 1; a.intensity = 2.6; a.gammaCorrection = false; a.halfRes = q === 'medium'; this.ao.autoDetectTransparency = false; a.transparencyAware = false; /* it would walk the whole city twice more per frame */ a.color = new THREE.Color('#0b0d12'); this.ao.setQualityMode(q === 'high' ? 'Medium' : 'Low')
      this.temporal = new Temporal(this.ao); this.mirror = new Mirror(); this.look.steps = q === 'high' ? 14 : 8
    }
  }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio, PROFILE[this.settings.quality].ratio) * (this.temporal ? 1 : this.scale); this.camera.aspect = w / h; this.camera.fov = this.wide = w / h < 1 ? 78 : 66; this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h); this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'; this.share()
  }
  start() { cancelAnimationFrame(this.raf); this.last = performance.now(); this.acc = this.frames = 0; const loop = (t: number) => { if (this.disposed) return; this.raf = requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (t - this.last) / 1000)); this.last = t; this.render(dt); this.measure(dt) }; this.raf = requestAnimationFrame(loop) }
  /** The flight from the menu's picture into the player's eyes. The figure of the menu becomes the player while the camera is high up, and day breaks on the way. */
  playIntro() {
    if (this.still()) { this.stopDemo(); this.breakDay(0); this.home(); this.player.enabled = true; return Promise.resolve() }
    if (!this.demo) this.player.enabled = false; const v = this.demo?.speed.clone(); this.breakDay(ARRIVAL.dive + 1.4); this.hooks.event({ type: 'rise' })
    return new Promise<void>((done) => { this.intro = { fly: new Arrival(this.camera, START, START_YAW, v), done } })
  }
  skipIntro() { if (this.intro && this.intro.fly.t > 0.4) this.intro.fly.t = ARRIVAL.end }
  private walk = 0; private walked = 0
  private render(dt: number) { const T = this.trainer.state; dt *= T.time; if (!T.frozen) this.time += dt; this.trainer.flow(dt); this.tick(dt); this.draw(dt) }
  private worst = 0; private longest = 0
  get perf() { return { worst: this.worst, share: this.temporal ? PROFILE[this.settings.quality].share * this.pace.scale : this.scale } }
  system() {
    const g = this.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), b = this.renderer.getDrawingBufferSize(new THREE.Vector2()), N = { low: 'alacsony', medium: 'közepes', high: 'magas' }
    return [`Minőség: ${N[this.settings.quality]}, kép ${b.x}×${b.y}, elmosódás ${this.settings.blur}`, `Autó: ${this.driving ? `vezeted, ${Math.round(this.car.kmh)} km/h` : 'áll'}`, `Videokártya: ${e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'ismeretlen'}`, `Böngésző: ${navigator.userAgent}`, `Hibák: ${this.faults.length ? '' : 'nem volt'}`, ...this.faults.map((f) => `  ${f}`)]
  }
  /** Times the picture at fixed places. Reading one pixel back makes the processor wait until the graphics card has really finished. */
  async bench() {
    cancelAnimationFrame(this.raf); this.raf = 0; const P = this.player, g = this.renderer.getContext(), px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px), out: Bench[] = [], on = P.enabled; this.pace.reset(); this.share(); P.enabled = false
    try {
      for (const [name, p, yaw, pitch] of BENCH) {
        P.place(p, yaw, pitch); this.moved(); for (let i = 0; i < 24; i++) this.render(0.016); sync(); await frame(); if (this.disposed) return out; this.render(0.016); sync()
        let sum = 0, worst = 0, n = 0; while (n < 40 && sum < 1500) { const t = performance.now(); this.render(0.016); sync(); const d = performance.now() - t; sum += d; worst = Math.max(worst, d); n++ } const r = this.renderer.info.render; out.push({ name, ms: sum / n, worst, calls: r.calls, triangles: r.triangles }); await frame(); if (this.disposed) return out
      } return out
    } finally { P.enabled = on; if (!this.disposed && !this.resting) this.start() }
  }
  private draw(dt: number) { this.renderer.info.reset(); this.turn = (this.turn + 0.618034) % 1; this.sun.shadow.radius = this.grain + (this.temporal ? this.turn * 0.98 : 0); this.camera.updateMatrixWorld()
    const M = this.mirror, h = this.ground(...this.player.pos), on = this.trainer.state.mirror && !!M?.seen(this.camera, h); const T = this.trainer.state, again = on && M!.due(this.camera); if (again) M!.aim(this.camera, h, dt * 2); if (on) shared.mirrorK.value = 1; else M?.off(); const eye = this.camera.position; this.horizon.off = !this.town.houses.visible || !T.cull; this.horizon.see(eye.x, -eye.z, eye.y, on ? M!.level : h); this.town.select(this.camera, again ? M!.camera : undefined); this.veg.cull(this.camera, on ? M!.camera : undefined); if (again) { this.body?.whole(true); M!.render(this.renderer, this.scene); this.body?.whole(false) }
    this.look.blur = this.settings.blur * (this.driving ? 1 : 0.4); this.look.bloom = T.bloom && (this.driving || shared.glow.value > 0 || this.dawn < 1) ? 0.09 : 0; const box = this.wagon?.track(); this.look.mover = this.driving ? box : undefined
    shared.beam.value = +this.driving; if (this.driving && box) shared.beamM.value.copy(box.now).invert()
    if (this.temporal) this.temporal.render(this.renderer, this.camera, dt, this.look); else { this.renderer.render(this.scene, this.camera); this.air?.draw(this.renderer, this.camera, null) }
    this.rainfall?.draw(this.renderer, this.camera, this.temporal?.depth ?? null, T.frozen ? 0 : dt, this.wind) }
  private tick(dt: number) {
    shared.time.value = this.time; const P = this.player, held = !this.active() && (this.game.mode === 'count' || this.game.mode === 'run'), T = this.trainer; if (this.dawning) this.day(Math.min(1, this.dawn + dt * this.dawning)); if (this.demo) this.demo.steer(dt); else if (this.active()) T.update(dt); this.drive(held ? 0 : dt); this.limp(held ? 0 : dt); P.update(held ? 0 : dt); if (P.enabled && !held && !this.demo) { this.game.update(P.pos, dt, !P.cheat.fly); this.guide(); this.walk += Math.max(0, P.distance - this.walked); this.walked = P.distance; if (this.walk > 100) { this.game.walked(this.walk); this.walk = 0 } }
    const D = this.demo; this.gates.update(this.game.route, this.game.next, this.game.mode === 'count' || this.game.mode === 'run', dt, this.time)
    if (this.body) { this.body.update(P, dt); if (this.smash?.land && !P.limp && P.enabled && !P.cheat.fly) { this.fall(new THREE.Vector3(P.vel.x, -this.smash.land * 0.6, -P.vel.y), 0.4); this.smash = undefined } this.body.group.visible = T.state.body && !this.driving; this.body.face(Boolean(D || this.intro) || T.outside); this.me.follow(this.driving ? this.wagon!.group.position.setY(this.car.level) : this.body.group.position) } if (this.intro) this.arrive(dt); else if (D) D.film(this.camera, dt); else if (this.driving) this.chase.update(this.camera, P, this.car, dt); else T.view(this.camera, dt)
    this.wagon?.update(this.car, this.camera.position, this.time, dt); this.shower(dt)
    this.wind[0] = (1.1 + Math.sin(this.time * 0.21) * 0.8) * this.blow; this.wind[1] = (0.5 + Math.cos(this.time * 0.17) * 0.6) * this.blow; this.air?.update(T.state.frozen ? 0 : dt, { eye: this.camera.position, car: this.car, driving: this.driving, gas: this.gas, box: this.wagon?.group.matrixWorld, haze: Math.min(1, this.settings.quality === 'low' ? 0 : shared.lamps.value * 0.55 + shared.rain.value * 0.45 + this.look.mist * 8), wind: this.wind })
    const fov = this.intro ? this.intro.fly.fov : D ? D.fov : this.wide + (this.driving ? this.chase.fov : P.kick) + T.state.fov; if (Math.abs(fov - this.camera.fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    const p = this.camera.position; this.updates.forEach((f) => f(this.time)); this.birds.update(this.time); this.veg.update(p); this.town.update(p)
    const gone = Math.hypot(p.x - this.shadowAt.x, p.z - this.shadowAt.z); if (gone > 60 || (gone > 14 && !this.shadow.busy)) { this.updateShadow(p, gone > 60); this.shadowAt.copy(p) } else if (this.creep && !this.shadow.busy && this.lit.distanceToSquared(SUN) > 2e-5) { this.creep = false; this.lit.copy(SUN); this.updateShadow(p, false); this.shadowAt.copy(p) }
    this.renderer.shadowMap.needsUpdate = true; if (!this.resting) this.audio.update({ x: p.x, y: -p.z, h: p.y, yaw: T.state.view === 'front' && !this.intro && !this.driving ? P.yaw + Math.PI : P.yaw }, dt)
    if (D || this.intro) return
    // HUD: only what changed. A place counts once the walker has been there for a moment, so its name does not flicker at borders.
    const st = { gait: P.gait, stamina: Math.round((this.driving ? this.car.nitro : P.stamina) * 50) / 50, tired: P.tired, running: P.running }, k = `${st.gait}${st.stamina}${st.tired}${st.running}`; if (k !== this.sent) { this.sent = k; this.hooks.status(st) }
    this.placeT += dt; if (this.placeT > 0.12) {
      this.placeT = 0; const [x, y] = P.pos, n = this.placeName(x, y), b = this.world.bounds; if (n !== this.spot) { this.spot = n; this.spotFor = 0 } else this.spotFor += 0.12; if (this.shown !== this.spot && (this.spotFor > 0.9 || !this.shown)) { this.shown = this.spot; this.hooks.place(this.shown) }
      this.hooks.edge(!P.cheat.fly && (x < b.x0 + 4 || x > b.x1 - 4 || y < b.y0 + 4 || y > b.y1 - 4))
      const q = !P.enabled || P.cheat.fly || P.gait === 'limp' ? undefined : this.driving ? (this.car.speed < 2.5 ? { id: 'alight', verb: 'Kiszállok', name: '' } : undefined) : this.byCar() ? { id: 'board', verb: 'Beszállok', name: 'autó' } : P.seat ? { id: 'stand', verb: 'Felállok', name: '' } : this.game.mode === 'count' || this.game.mode === 'run' ? undefined : this.actions?.find(P.pos, P.yaw); if ((q?.id ?? '') !== this.promptId) { this.promptId = q?.id ?? ''; this.hooks.prompt(q ?? null) }
    }
  }
  private arrive(dt: number) {
    const I = this.intro!, was = I.fly.t
    // placing the player also puts the camera into their eyes, so it comes before the flight moves the camera
    if (this.demo && was >= ARRIVAL.swap) { this.stopDemo(); this.body?.snap(); if (I.fly.done) this.home(); else { this.player.reset(); this.player.place(START, START_YAW, START_PITCH) } }
    const left = I.fly.film(this.camera, dt), t = I.fly.t; if (was < ARRIVAL.dive && t >= ARRIVAL.dive) this.hooks.event({ type: 'dive' })
    if (left < 0.8 && t > ARRIVAL.swap && this.body) this.body.group.visible = false
    if (I.fly.done) { this.intro = undefined; this.breakDay(0); this.player.enabled = true; this.shown = this.spot = this.promptId = this.sent = ''; this.placeT = 1; this.hooks.event({ type: 'enter' }); I.done() }
  }
  private updateShadow(p: THREE.Vector3, all: boolean) {
    const half = PROFILE[this.settings.quality].half, f = new THREE.Vector3(); this.camera.getWorldDirection(f); const x = p.x + f.x * half * 0.25, z = p.z + f.z * half * 0.25; if (all) this.shadow.now(x, z); else this.shadow.soon(x, z)
  }
  placeName(x: number, y: number) {
    for (const [n, r] of this.city.squares) if (inPolygon(x, y, r[0])) return n
    let best = 16, name = ''; for (const [n, l] of this.city.streets) for (let i = 0; i + 1 < l.length; i++) { const d = segDist(x, y, l[i], l[i + 1])[0]; if (d < best) { best = d; name = n } } return name
  }
  /** Lowers the render resolution when the machine cannot keep up, instead of letting the frame rate collapse. */
  private pace = new Pace()
  /** Draws a smaller or larger share of the picture without starting it anew. */
  private share() { const k = PROFILE[this.settings.quality].share * this.pace.scale; shared.fine.value = k; const v = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.temporal?.setSize(v.x, v.y, k); const m = this.settings.quality === 'high' ? 0.42 : 0.3; this.mirror?.setSize(v.x * m * this.pace.scale, v.y * m * this.pace.scale) }
  private measure(dt: number) {
    this.acc += dt; this.frames++; this.longest = Math.max(this.longest, dt * 1000); if (this.acc < 1) return; this.worst = this.longest; this.longest = 0
    const fps = this.frames / this.acc; this.acc = this.frames = 0; this.hooks.fps(fps); if (document.hidden || !document.hasFocus() || this.intro) { this.slow = 0; return } // background tabs are throttled by the browser
    if (this.temporal) { if (this.pace.tell(fps)) this.share(); return }
    this.slow = fps < 42 ? this.slow + 1 : 0; if (this.slow >= 4 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.15); this.slow = 0; this.resize() }
  }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cleanup.forEach((f) => f()); this.player?.dispose(); this.audio.dispose(); this.temporal?.dispose(); this.veg?.dispose(); this.air?.dispose(); this.rainfall?.dispose(); shared.lampT.value?.dispose(); this.shadow.dispose()
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const k of m.material ? [m.material].flat() : []) { for (const v of Object.values(k)) if (v instanceof THREE.Texture) v.dispose(); k.dispose() } }); if (this.walk) this.game.walked(this.walk); this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
