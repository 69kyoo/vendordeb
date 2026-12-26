import * as THREE from 'three'
import type { CollisionWorld } from './collision'
import { inPolygon } from './geo'
import type { Game, Landmark } from './game'
import { FLY_FAR, FLY_TOP, RADIUS, type Player } from './player'
import { HOUR, type Sky, skyOf } from './sky'
import { WEATHER } from './weather'
import type { Bench, TrainerApi, TrainerInfo, TrainerState, View, WeatherName } from './trainer-types'
import type { P2 } from './types'
import { churchWorld } from './world/church'

export const DEFAULTS: TrainerState = { fly: false, flySpeed: 14, clip: false, breath: false, ragdoll: true, speed: 1, jump: 1, gravity: 1, time: 1, view: 'first', fov: 0, body: true, hud: true, sky: 'golden', clock: -1, flow: 0, clouds: 0, wind: 1, storm: false, frozen: false, nitro: false, power: 1, grip: 1, mirror: true, bloom: true, cull: true, fog: 1, wet: 1, rain: 0, houses: true, trees: true, birds: true, shadows: true, solids: false, detail: false, stats: false }
/** The part of the simulator that owns the picture. */
export interface Stage { sky(k: Sky, fog: number): void; rain(k: number): void; pour(k: number): void; /** Clouds and wind of the trainer have changed. */ weather(clouds: number, wind: number): void; bolt(): void; motor(m: { power: number; grip: number; nitro: boolean }): void; fetchCar(sit: boolean): boolean; tumble(thrown: boolean): boolean; bench(): Promise<Bench[]>; readonly perf: { worst: number; share: number }; /** Lines about the machine, the settings and what went wrong. */ system(): string[]; layer(k: 'houses' | 'trees' | 'birds' | 'shadows' | 'detail', on: boolean): void; moved(): void; redraw(): void; picture(): Promise<void>; readonly renderer: { info: { render: { calls: number; triangles: number } } } }
interface Deps { player: Player; game: Game; world: CollisionWorld; ground(x: number, y: number): number; scene: THREE.Object3D; church: P2[]; stage: Stage }
interface Spot { p: P2; h: number; at: P2; look: number }
/** Viewpoints in the air: standing point, height, and what they look at. */
const HIGH: Record<string, { name: string } & Spot> = {
  'high-church': { name: 'Nagytemplom, a tornyok magasságából', p: churchWorld(0, 62), h: 38, at: churchWorld(0, 0), look: 32 },
  'high-square': { name: 'Kossuth tér, a tornyok közül', p: churchWorld(0, 12), h: 58, at: [-6, -70], look: 0 },
  'high-piac': { name: 'A Piac utca fölött', p: [42, -250], h: 42, at: [8, -60], look: 12 },
  'high-city': { name: 'Az egész belváros', p: [-30, -330], h: 190, at: [-8, 0], look: 0 },
}
const START: Spot = { p: churchWorld(1.5, 50), h: 0, at: churchWorld(1.5, 0), look: 12 }
const turn = (a: P2, b: P2) => Math.atan2(-(b[0] - a[0]), b[1] - a[1]), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
/** Where to stand to see a place: open ground in front of it, on the side of the main square if possible, with nothing built in between. */
export function standSpot(W: CollisionWorld, t: Pick<Landmark, 'x' | 'y' | 'r'>): P2 {
  const home = turn([t.x, t.y], START.p), indoors = W.inBuilding(t.x, t.y)
  for (const d of [0.7, 0.9, 1.1, 0.5, 1.4]) for (let i = 0; i < 24; i++) {
    const a = home + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 12), dx = -Math.sin(a), dy = Math.cos(a), l = t.r * d, p: P2 = [t.x + dx * l, t.y + dy * l]
    if (W.free(...p, RADIUS) && (indoors || W.sight(t.x, t.y, dx, dy, l) >= l)) return p
  }
  return W.nearestFree([t.x, t.y], RADIUS) ?? START.p
}
/** Flight path over the places, nearest first, one point every 2 m. It climbs before roofs and higher still before the church. */
export function tourPath(from: P2, h: number, places: P2[], W: CollisionWorld, church: P2[]): { path: THREE.Vector3[]; stops: { at: P2; i: number }[] } {
  const left = [...places], order: P2[] = []; let p = from; while (left.length) { left.sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1])); order.push((p = left.shift()!)) }
  const curve = new THREE.CatmullRomCurve3([from, ...order].map(([x, y]) => new THREE.Vector3(x, 0, -y)), false, 'centripetal'), n = Math.max(2, Math.ceil(curve.getLength() / 2)), path = curve.getSpacedPoints(n)
  const want = path.map((q) => (inPolygon(q.x, -q.z, church) ? 68 : W.inBuilding(q.x, -q.z) ? 34 : 17)), near = want.map((_, i) => Math.max(...want.slice(Math.max(0, i - 9), i + 10)))
  path.forEach((q, i) => { const w = near.slice(Math.max(0, i - 9), i + 10), a = w.reduce((s, v) => s + v, 0) / w.length, k = Math.min(1, i / 12); q.y = h + (a - h) * k * k * (3 - 2 * k) })
  let i0 = 0; const stops = order.map((at) => { let b = Infinity, i = i0; for (let j = i0; j < path.length; j++) { const d = Math.hypot(path[j].x - at[0], path[j].z + at[1]); if (d < b) { b = d; i = j } } i0 = i; return { at, i } }); return { path, stops }
}
const BOOM: Record<'close' | 'far', { back: number; side: number; up: number }> = { close: { back: 2.6, side: 0.45, up: 0.08 }, far: { back: 5.5, side: 0, up: 0.45 } }
/** The outside cameras. Buildings pull them in, lamp posts and trees do not. */
export class Rig {
  private k = 1; /** 0..1: how far the camera has left the eyes of a fallen body. */ out = 0; private eye = new THREE.Vector3(); private lift = 0; private last: View = 'first'; private f = new THREE.Vector3(); private r = new THREE.Vector3(); private o = new THREE.Vector3(); private at = new THREE.Vector3()
  constructor(private world: CollisionWorld, private ground: (x: number, y: number) => number) {}
  update(cam: THREE.PerspectiveCamera, P: Player, view: View, dt: number) {
    if (view !== this.last) { this.last = view; this.k = 1 }
    const inside = view === 'first'; if (inside) { this.out += (+P.limp - this.out) * damp(P.limp ? 5 : P.rise > 0 ? 2.2 : 9, dt); if (this.out < 0.01) { this.out = 0; return } this.eye.copy(cam.position); } else this.out = 0; const boom = inside ? 'close' : view
    const [x, y] = P.pos, cp = Math.cos(P.pitch), sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), h = P.level + 1.56 - 0.5 * P.crouch - 0.45 * P.sit - 0.25 * P.slide - 0.3 * P.flat
    this.at.set(x, h, -y); this.f.set(-sy * cp, Math.sin(P.pitch), -cy * cp); this.r.set(cy, 0, -sy)
    if (boom === 'top') { cam.position.set(x, P.level + 35, -y); cam.rotation.set(-Math.PI / 2, P.yaw, 0, 'YXZ'); return }
    if (boom === 'front') this.o.copy(this.f).multiplyScalar(2.3); else { const b = BOOM[boom]; this.o.copy(this.f).multiplyScalar(-b.back).addScaledVector(this.r, b.side); this.o.y += b.up }
    let k = 1; const l = Math.hypot(this.o.x, this.o.z); if (!P.cheat.fly && !P.cheat.clip && l > 0.01) k = Math.min(1, Math.max(0.12, (this.world.sight(x, y, this.o.x / l, -this.o.z / l, l + 0.35) - 0.35) / l))
    this.k = k < this.k ? k : this.k + (k - this.k) * damp(4, dt); cam.position.copy(this.at).addScaledVector(this.o, this.k); cam.position.y = Math.max(cam.position.y, this.ground(cam.position.x, -cam.position.z) + 0.25)
    // a body that lies behind the parked car is seen over its roof
    const over = P.flat > 0.02 && this.world.movers.some((m) => Math.hypot(cam.position.x - m.x, -cam.position.z - m.y) < m.r + 0.25); this.lift += ((over ? 1 : 0) - this.lift) * damp(9, dt); if (this.lift > 0.01) cam.position.y += Math.max(0, this.ground(x, y) + 1.85 - cam.position.y) * this.lift
    if (view === 'front') { const dx = x - cam.position.x, dy = h - cam.position.y, dz = -y - cam.position.z; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ') } else cam.rotation.set(P.pitch, P.yaw, 0, 'YXZ')
    if (inside) cam.position.lerp(this.eye, 1 - this.out * this.out * (3 - 2 * this.out))
  }
}
const COLOR = { wall: '#ff4d4d', stand: '#ffd24a', vault: '#5dff8f' }
/** Cages around everything that stops the walker, drawn up to 3 m. */
function cages(W: CollisionWorld, ground: (x: number, y: number) => number) {
  const p: number[] = [], c: number[] = []; for (const o of W.outlines()) { const k = new THREE.Color(COLOR[o.kind]), top = Math.min(o.top, 3); o.p.forEach((a, i) => { const z = ground(...a), b = o.p[i + 1], add = (x: number, y: number, h: number) => { p.push(x, h, -y); c.push(k.r, k.g, k.b) }; add(...a, z + 0.04); add(...a, Math.max(z + 0.1, top)); if (b) for (const h of [0, 1]) { const y0 = h ? Math.max(z + 0.1, top) : z + 0.04; add(...a, y0); add(...b, y0) } }) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }))
}
const LAYERS = ['houses', 'trees', 'birds', 'shadows', 'detail'] as const, CHEATS = ['fly', 'flySpeed', 'clip', 'breath', 'speed', 'jump', 'gravity'] as const
/** The engine behind the trainer menu: flight, cameras, teleports, time of day and test views. */
export class Trainer implements TrainerApi {
  readonly state: TrainerState = { ...DEFAULTS }; readonly places: TrainerApi['places']
  private subs = new Set<() => void>(); private rig: Rig; private box?: THREE.LineSegments; private keep?: { p: P2; feet: number; yaw: number; pitch: number; fly: boolean }; private trip?: ReturnType<typeof tourPath> & { s: number; v: number }
  constructor(private d: Deps) {
    this.rig = new Rig(d.world, d.ground); this.places = [{ id: 'start', name: 'Kezdőpont' }, ...d.game.places.map(({ id, name }) => ({ id, name })), ...Object.entries(HIGH).map(([id, { name }]) => ({ id, name, high: true }))]
  }
  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f) } }
  private tell() { this.subs.forEach((f) => f()) }
  /** Something helps the runner right now. */
  get cheating() { const s = this.state; return s.fly || s.clip || s.breath || s.speed !== 1 || s.jump !== 1 || s.gravity !== 1 || s.time !== 1 || this.touring }
  /** From now on this run is practice. */
  private spoil() { const g = this.d.game; if (g.mode === 'count' || g.mode === 'run') g.practice = true }
  set<K extends keyof TrainerState>(k: K, v: TrainerState[K]) { const S = this.state; if (k === 'sky') { S.flow = 0; if (S.clock >= 0) { S.sky = v as TrainerState['sky']; this.put('clock', -1); this.tell(); return } } else if (k === 'flow' && v && S.clock < 0) S.clock = HOUR[S.sky]; if (S[k] === v) return; if (k === 'fly') { this.lent = false; if (!v) this.trip = undefined } this.put(k, v); this.tell() }
  private put<K extends keyof TrainerState>(k: K, v: TrainerState[K]) {
    const { player: P, stage, scene, world, ground } = this.d, S = this.state, was = S[k]; S[k] = v; if ((CHEATS as readonly string[]).includes(k)) (P.cheat as Record<string, unknown>)[k] = v
    if (k === 'fly') { if (v) { P.standUp(); P.vz = 4 } else if (was) { if (S.clip) P.airTime = 0; else P.settle() } } else if (k === 'clip' && !v && was && !S.fly) P.settle()
    else if (k === 'sky' || k === 'fog' || k === 'clock') stage.sky(skyOf(S), S.fog); else if (k === 'clouds' || k === 'wind') stage.weather(S.clouds, S.wind); else if (k === 'nitro' || k === 'power' || k === 'grip') stage.motor(S); else if (k === 'wet') stage.rain(S.wet); else if (k === 'rain') stage.pour(S.rain); else if ((LAYERS as readonly string[]).includes(k)) stage.layer(k as (typeof LAYERS)[number], v as boolean)
    else if (k === 'solids') { if (v && !this.box) scene.add((this.box = cages(world, ground))); if (this.box) this.box.visible = v as boolean }
    if (this.cheating) this.spoil()
  }
  weather(k: WeatherName) { const w = WEATHER[k]; for (const n of Object.keys(w) as (keyof typeof w)[]) if (this.state[n] !== w[n]) this.put(n, w[n]); this.tell() }
  bolt() { this.d.stage.bolt() }
  tumble(thrown: boolean) { if (this.racing) return false; if (this.state.fly) this.put('fly', false); const ok = this.d.stage.tumble(thrown); this.tell(); return ok }
  private get racing() { const m = this.d.game.mode; return m === 'count' || m === 'run' }
  car(sit: boolean) { if (this.racing) return false; if (sit && this.state.fly) this.land(); const ok = this.d.stage.fetchCar(sit); this.tell(); return ok }
  /** The trainer's clock goes on. The menu hears of it every quarter of an hour. */
  flow(dt: number) { const S = this.state; if (!S.flow || S.clock < 0 || dt <= 0) return; const was = Math.floor(S.clock * 4); this.put('clock', (S.clock + (S.flow * dt) / 60) % 24); if (Math.floor(S.clock * 4) !== was) this.tell() }
  measuring = false; bench: Bench[] = []
  clearBench() { if (this.bench.length) { this.bench = []; this.tell() } }
  async measure() {
    if (this.racing || this.measuring) return false; const back = this.here(), { view, fly, flow } = this.state; this.trip = undefined; this.measuring = true; this.bench = []; this.state.flow = 0; if (fly) this.put('fly', false); this.put('view', 'first'); this.tell()
    try { this.bench = await this.d.stage.bench() } finally { this.measuring = false; this.state.flow = flow; this.put('view', view); this.back(back) } return true
  }
  report() {
    const P = this.d.player, S = this.state, i = this.info(), n = (v: number, d = 1) => v.toFixed(d), k = this.here(), own = (Object.keys(DEFAULTS) as (keyof TrainerState)[]).filter((q) => S[q] !== DEFAULTS[q]).map((q) => `${q}=${typeof S[q] === 'number' ? +(S[q] as number).toFixed(2) : S[q]}`)
    return ['VENDORDEB hibajelentés', `Hely: ${n(i.x)}, ${n(i.y)} m, magasság ${n(i.h)} m, irány ${Math.round(i.heading)}°`, `Helykód: VD:${[...k.p, k.feet, k.yaw, k.pitch].map((v) => +v.toFixed(3)).join(',')},${+k.fly}`, `Mozgás: ${P.gait}, játékmód: ${this.d.game.mode}`, `Trainer: ${own.join(', ') || 'alaphelyzet'}`, `Rajzolás: ${i.calls} hívás, ${n(i.triangles / 1e6, 2)} millió háromszög, leglassabb képkocka ${n(i.worst)} ms, felbontás ${Math.round(i.share * 100)}%`, ...this.d.stage.system(), ...(this.bench.length ? ['Sebességmérés:', ...this.bench.map((b) => `  ${b.name}: ${n(b.ms)} ms, leglassabb ${n(b.worst)} ms, ${b.calls} hívás`)] : [])].join('\n')
  }
  goCode(text: string) {
    const m = /VD:((?:-?\d+(?:\.\d+)?,){5})([01])/.exec(text); if (!m) return false; const [x, y, feet, yaw, pitch] = m[1].split(',').map(Number); if (Math.abs(x) > FLY_FAR || Math.abs(y) > FLY_FAR || Math.abs(pitch) > 1.6) return false
    this.lent = false; this.back({ p: [x, y], feet, yaw, pitch, fly: m[2] === '1' }); return true
  }
  /** V key: own eyes, close behind, further behind. */
  cycle() { const l: View[] = ['first', 'close', 'far']; this.set('view', l[(l.indexOf(this.state.view) + 1) % 3]) }
  reset() { this.lent = false; const air = this.state.fly || this.state.clip; this.trip = undefined; for (const k of Object.keys(DEFAULTS) as (keyof TrainerState)[]) if (this.state[k] !== DEFAULTS[k]) this.put(k, DEFAULTS[k]); if (air) this.down(); this.tell() }
  /** For a new visit: also forgets the saved position. */
  clear() { this.keep = undefined; this.reset() }
  private go(p: P2, yaw: number, pitch: number, h?: number) { const P = this.d.player; this.spoil(); this.trip = undefined; P.place(p, yaw, pitch); if (h !== undefined) this.lift(h); this.d.stage.moved(); this.tell() }
  private lift(h: number) { const P = this.d.player; P.feet = P.level = Math.min(FLY_TOP, Math.max(this.d.ground(...P.pos), h)); P.update(0) }
  private visit(s: Spot) { const eye = s.h + 1.69; this.go(s.p, turn(s.p, s.at), Math.atan2(s.look - eye, Math.hypot(s.at[0] - s.p[0], s.at[1] - s.p[1])), s.h || undefined) }
  /** Flight was switched on by a high viewpoint, not by the player: a place on the ground ends it again. */
  private lent = false
  teleport(id: string) {
    if (this.lent && !HIGH[id]) { this.lent = false; if (this.state.fly) this.put('fly', false) }
    if (id === 'start') { this.visit(START); return } const h = HIGH[id]; if (h) { if (!this.state.fly) { this.put('fly', true); this.lent = true } this.visit(h); this.d.player.vz = 0; return }
    const t = this.d.game.places.find((l) => l.id === id); if (!t) return; const big = this.d.world.inBuilding(t.x, t.y) || t.r > 12; this.visit({ p: standSpot(this.d.world, t), h: 0, at: [t.x, t.y], look: big ? 5 : 2.4 })
  }
  toTarget() {
    const { game: g, player: P, world } = this.d, t = g.target(P.pos); if (!t) return false; if ('id' in t) { this.teleport((t as Landmark).id); return true }
    const q = g.route?.points[g.next + 1], p = world.nearestFree([t.x, t.y], RADIUS) ?? [t.x, t.y]; this.go(p, q ? turn(p, q) : P.yaw, 0.02); return true
  }
  rise(m: number) { this.trip = undefined; if (!this.state.fly) this.put('fly', true); const P = this.d.player; this.spoil(); P.vz = 0; this.lift(P.feet + m); this.d.stage.moved(); this.tell() }
  private down() { const P = this.d.player; this.go(this.d.world.nearestFree(P.pos, RADIUS) ?? START.p, P.yaw, Math.max(-0.4, Math.min(0.4, P.pitch))) }
  land() { this.trip = undefined; if (this.state.fly) this.put('fly', false); this.down() }
  get saved() { return Boolean(this.keep) }
  private here(): NonNullable<Trainer['keep']> { const P = this.d.player; return { p: [...P.pos], feet: P.feet, yaw: P.yaw, pitch: P.pitch, fly: this.state.fly } }
  savePosition() { this.keep = this.here(); this.tell() }
  loadPosition() { if (!this.keep) return false; this.back(this.keep); return true }
  private back(k: NonNullable<Trainer['keep']>) {
    if (k.fly !== this.state.fly) this.put('fly', k.fly); this.d.player.vz = 0
    const p = k.fly || this.state.clip ? k.p : this.d.world.free(...k.p, RADIUS) || !this.d.world.inBuilding(...k.p) ? k.p : this.d.world.nearestFree(k.p, RADIUS) ?? START.p; this.go(p, k.yaw, k.pitch, k.feet)
  }
  get touring() { return Boolean(this.trip) }
  tour(on: boolean) {
    if (!on) { if (this.trip) { this.trip = undefined; this.tell() } return } const { player: P, game, world, church } = this.d; if (!this.state.fly) this.put('fly', true); this.spoil(); P.vz = 0; P.vel.set(0, 0)
    this.trip = { ...tourPath([...P.pos], P.feet, game.places.map((l) => [l.x, l.y]), world, church), s: 0, v: 0 }; this.tell()
  }
  discoverAll() { this.d.game.setFound(true) }
  forgetAll() { this.d.game.setFound(false) }
  picture() { return this.d.stage.picture() }
  info(): TrainerInfo { const P = this.d.player, r = this.d.stage.renderer.info.render, deg = (-P.yaw * 180) / Math.PI; return { x: P.pos[0], y: P.pos[1], h: P.feet, heading: ((deg % 360) + 360) % 360, speed: P.grounded ? P.speed : Math.hypot(P.speed, P.vz), calls: r.calls, triangles: r.triangles, ...this.d.stage.perf, hour: this.state.clock < 0 ? HOUR[this.state.sky] : this.state.clock } }
  /** Before the player moves. */
  update(dt: number) {
    const P = this.d.player, T = this.trip; if (this.cheating) this.spoil(); if (!T || !P.enabled || dt <= 0) return
    if ((['forward', 'back', 'left', 'right', 'jump', 'crouch'] as const).some((a) => P.down(a))) { this.tour(false); return }
    const last = T.path.length - 1; T.v += (15 - T.v) * damp(1.2, dt); T.s = Math.min(last, T.s + (T.v * dt) / 2); const i = Math.min(last - 1, Math.floor(T.s)), q = T.path[i].clone().lerp(T.path[i + 1], T.s - i)
    P.pos = [q.x, -q.z]; P.feet = P.level = Math.max(q.y, this.d.ground(q.x, -q.z)); P.vel.set(0, 0); P.vz = 0
    // eyes on the place ahead until it is almost below
    const n = T.stops.find((o) => o.i > T.s + 7) ?? T.stops[T.stops.length - 1], far = Math.hypot(n.at[0] - q.x, n.at[1] + q.z), e = damp(1.8, dt); if (far > 6) P.look(P.yaw + wrap(turn([q.x, -q.z], n.at) - P.yaw) * e, P.pitch + (Math.max(-0.75, Math.atan2(4 - q.y, far)) - P.pitch) * e)
    if (T.s >= last) this.tour(false)
  }
  /** The camera is far enough from the eyes to see the own head. */ get outside() { return this.state.view !== 'first' || this.rig.out > 0.4 }
  /** After the player and the body moved: outside cameras replace the eyes. */
  view(cam: THREE.PerspectiveCamera, dt: number) { this.rig.update(cam, this.d.player, this.state.view, dt) }
}
