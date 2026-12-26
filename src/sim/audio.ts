import { BEDS, SHOTS } from '../data-audio'
import { segDist } from './geo'
import type { CityData, Gait, P2 } from './types'
/** Overall level: brings the quiet square to about -30 dB RMS at the default volume; a limiter catches peaks. */
const LOUD = 2.2
const rand = (a: number, b: number) => a + Math.random() * (b - a), pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/**
 * An endless bed made of long recordings. Two players take turns: each picks a recording, a random starting point and a random length,
 * and the next one fades in over the end of the last. Nothing is ever looped, so no restart can be heard.
 */
class Bed {
  readonly out: GainNode; private decks: { el: HTMLAudioElement; g: GainNode }[] = []; private i = 0; private next = 0; private last = ''; private lastAt = 0; private dead = false; readonly log: { name: string; at: number; from: number }[] = []
  constructor(private c: AudioContext, private files: string[], to: AudioNode, private fade = 9) {
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(to)
    for (let k = 0; k < 2; k++) { const el = new Audio(), g = c.createGain(); el.preload = 'auto'; (el as any).preservesPitch = false; g.gain.value = 0; c.createMediaElementSource(el).connect(g).connect(this.out); this.decks.push({ el, g }) }
  }
  /** Called a few times per second; starts the next recording when it is due. */
  tick() {
    const t = this.c.currentTime; if (this.dead || t < this.next) return
    const pool = this.files.length > 1 ? this.files.filter((f) => f !== this.last) : this.files, f = pick(pool), D = BEDS[f], len = Math.min(D * 0.72, rand(38, 66)), room = D - len - 1; let from = rand(0, room)
    if (f === this.last && Math.abs(from - this.lastAt) < room * 0.3) from = (from + room * 0.5) % room
    const { el, g } = this.decks[this.i], old = this.decks[1 - this.i], F = this.log.length ? this.fade : 3.5; this.i = 1 - this.i; this.last = f; this.lastAt = from; this.log.push({ name: f, at: t, from }); if (this.log.length > 60) this.log.shift()
    const curve = (up: boolean) => Float32Array.from({ length: 33 }, (_, k) => Math.sin(((up ? k : 32 - k) / 32) * Math.PI * 0.5)), src = `audio/${f}.mp3`
    this.next = t + len - this.fade
    const go = () => { if (this.dead) return; const now = this.c.currentTime; el.playbackRate = rand(0.97, 1.03); void el.play().then(() => { g.gain.cancelScheduledValues(0); g.gain.setValueCurveAtTime(curve(true), this.c.currentTime, F); if (old.el.src && !old.el.paused) { old.g.gain.cancelScheduledValues(0); old.g.gain.setValueCurveAtTime(curve(false), this.c.currentTime, this.fade); setTimeout(() => { if (this.decks[this.i] === old) old.el.pause() }, (this.fade + 0.3) * 1000) } this.next = this.c.currentTime + len - this.fade }).catch(() => { this.next = now + 3 }) }
    if (!el.src.endsWith(src)) el.src = src
    const seek = () => { el.currentTime = from; el.addEventListener('seeked', go, { once: true }) }; if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true })
  }
  level(v: number, s = 1.6) { this.out.gain.setTargetAtTime(v, this.c.currentTime, s) }
  dispose() { this.dead = true; for (const d of this.decks) { d.el.pause(); d.el.removeAttribute('src'); d.el.load() } }
}
export interface Ear { x: number; y: number; h: number; yaw: number }

/**
 * City sound from licensed field recordings (docs/ASSETS.md): crossfaded beds, sources with a place in space, and single calls and pass-bys at random moments.
 * Traffic is heard from where OpenStreetMap has roads, birds from where the trees stand, water from the fountains.
 */
export class Ambience {
  private ctx?: AudioContext; private out?: GainNode; private duck?: GainNode; private beds: Record<string, Bed> = {}; private roads: { bed: Bed; pan: PannerNode; f: BiquadFilterNode }[] = []; private waters: { x: number; y: number; k: number }[] = []; private water?: { bed: Bed; pan: PannerNode }
  private sprites: Record<string, AudioBuffer> = {}; private recent: Record<string, number[]> = {}; private busy: Record<string, number> = {}; private due = { bird: 4, car: 7, tram: rand(25, 60), gust: 0 }; private city?: Pick<CityData, 'trees' | 'traffic' | 'tracks' | 'furniture'>; private wind = 0.5; private windTo = 0.5; private acc = 0
  volume = 0.7; ear: Ear = { x: 0, y: 0, h: 1.7, yaw: 0 }
  /** What is being heard right now; read by the tests. */ readonly state = { traffic: 0, green: 0, roadAt: [] as P2[], shots: [] as { kind: string; i: number; t: number; d: number }[] }
  /** Must be called from a click, browsers keep sound off until then. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    const c = (this.ctx = new AudioContext()), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(c.destination)
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(comp); this.duck = c.createGain(); this.duck.connect(this.out)
    for (const n of Object.keys(SHOTS)) void fetch(`audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { this.sprites[n] = b }).catch((e) => console.warn('Hang nem tölthető be:', n, e))
  }
  /** Places the sources once the map is known and fades the city in. */
  open(city: Pick<CityData, 'trees' | 'traffic' | 'tracks' | 'furniture'>, fountain: P2) {
    const c = this.ctx; if (!c || !this.duck) return; this.city = city
    this.beds = { city: new Bed(c, ['city1', 'city2', 'city3'], this.duck, 11), wind: new Bed(c, ['wind1', 'wind2'], this.duck, 10), birds: new Bed(c, ['birds1', 'birds2'], this.duck, 10) }
    for (let k = 0; k < 2; k++) { const f = c.createBiquadFilter(), pan = this.panner(14, 1.15); f.type = 'lowpass'; f.frequency.value = 2500; f.connect(pan).connect(this.duck); this.roads.push({ bed: new Bed(c, k ? ['road2', 'road1'] : ['road1', 'road2'], f, 8), pan, f }) }
    const pan = this.panner(3.2, 1.25); pan.connect(this.duck); this.water = { bed: new Bed(c, ['water'], pan, 7), pan }; this.waters = [{ x: fountain[0], y: fountain[1], k: 1 }, ...city.furniture.fountain.map(([x, y]) => ({ x, y, k: 0.45 }))]
    this.out!.gain.setTargetAtTime(this.volume * LOUD, c.currentTime, 1.6)
  }
  private panner(ref: number, roll: number) { const p = this.ctx!.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 600; return p }
  private put(p: PannerNode, x: number, y: number, h: number, s = 0.25) { const t = this.ctx!.currentTime; p.positionX.setTargetAtTime(x, t, s); p.positionY.setTargetAtTime(h, t, s); p.positionZ.setTargetAtTime(-y, t, s) }
  update(e: Ear, dt: number) {
    const c = this.ctx; if (!c || !this.city || c.state !== 'running') return; this.ear = e
    const L = c.listener, t = c.currentTime, fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw)
    if (L.positionX) { L.positionX.setTargetAtTime(e.x, t, 0.03); L.positionY.setTargetAtTime(e.h, t, 0.03); L.positionZ.setTargetAtTime(-e.y, t, 0.03); L.forwardX.setTargetAtTime(fx, t, 0.03); L.forwardY.value = 0; L.forwardZ.setTargetAtTime(fz, t, 0.03) } else { (L as any).setPosition(e.x, e.h, -e.y); (L as any).setOrientation(fx, 0, fz, 0, 1, 0) }
    for (const k of ['bird', 'car', 'tram'] as const) this.due[k] -= dt
    this.acc += dt; if (this.acc < 0.2) return; const step = this.acc; this.acc = 0
    // surroundings
    const near: { d: number; w: number; p: P2 }[] = []; for (const [w, l] of this.city.traffic) { let b = { d: 1e9, w, p: [0, 0] as P2 }; for (let i = 0; i + 1 < l.length; i++) { const [d, u] = segDist(e.x, e.y, l[i], l[i + 1]); if (d < b.d) b = { d, w, p: [l[i][0] + (l[i + 1][0] - l[i][0]) * u, l[i][1] + (l[i + 1][1] - l[i][1]) * u] } } near.push(b) }
    near.sort((a, b) => b.w / (12 + b.d) - a.w / (12 + a.d)); const r0 = near[0], r1 = near.find((r) => Math.hypot(r.p[0] - r0.p[0], r.p[1] - r0.p[1]) > 45) ?? near[1]
    const traffic = clamp(near.slice(0, 6).reduce((s, r) => s + r.w * Math.exp(-r.d / 42), 0) * 0.62); let green = 0; for (const [x, y] of this.city.trees) { const d = Math.hypot(x - e.x, y - e.y); if (d < 60) green += Math.exp(-d / 20) } green = clamp(green / 7)
    this.state.traffic = traffic; this.state.green = green; this.state.roadAt = [r0.p, r1.p]
    // wind drifts slowly between calm and breezy
    this.due.gust -= step; if (this.due.gust < 0) { this.windTo = rand(0.2, 1); this.due.gust = rand(7, 20) } this.wind += (this.windTo - this.wind) * (1 - Math.exp(-step / 5))
    this.beds.city.level(0.2 + 0.24 * traffic); this.beds.wind.level((0.1 + 0.34 * green) * (0.35 + this.wind) * this.gale + 0.12 * Math.max(0, this.gale - 1)); this.beds.birds.level((0.05 + 0.3 * green) / Math.max(1, this.gale))
    ;[r0, r1].forEach((r, i) => { const R = this.roads[i]; this.put(R.pan, r.p[0], r.p[1], 1, 0.9); R.bed.level((i ? 0.5 : 0.75) * (0.35 + 0.65 * r.w)); R.f.frequency.setTargetAtTime(900 + 5200 * Math.exp(-r.d / 45), t, 0.8) })
    let w = this.waters[0], best = -1; for (const q of this.waters) { const s = q.k / (4 + Math.hypot(q.x - e.x, q.y - e.y)); if (s > best) { best = s; w = q } } const wd = Math.hypot(w.x - e.x, w.y - e.y); if (wd > 70) this.water!.bed.level(0, 1); else { this.put(this.water!.pan, w.x, w.y, 1.2, 0.5); this.water!.bed.level(1.15 * w.k) }
    for (const b of Object.values(this.beds)) b.tick(); this.roads.forEach((r) => r.bed.tick()); if (wd < 80) this.water!.bed.tick()
    if (this.due.bird < 0) { this.due.bird = rand(1.6, 7) * (1.9 - 1.3 * green); this.bird() }
    if (this.due.car < 0) { this.due.car = rand(5, 17) * (1.8 - traffic); this.vehicle('cars', this.city.traffic.filter((r) => r[0] > 0.3).map((r) => r[1]), 38, 150, rand(8, 12.5)) }
    if (this.due.tram < 0) { this.due.tram = rand(70, 170); this.vehicle('trams', this.city.tracks, 75, 210, rand(6, 9)) }
  }
  private bird() {
    const e = this.ear, all = this.city!.trees.filter((t) => { const d = Math.hypot(t[0] - e.x, t[1] - e.y); return d > 5 && d < 58 }), t = all.length ? pick(all) : undefined, a = rand(0, 6.28), d = rand(25, 55)
    const kind = Math.random() < 0.55 ? 'sparrow' : Math.random() < 0.68 ? 'blackbird' : 'tit'; this.shot(kind, t ? t[0] : e.x + Math.cos(a) * d, t ? t[1] : e.y + Math.sin(a) * d, rand(4, 9), rand(0.35, 0.8), { rate: rand(0.94, 1.06), ref: 7 })
  }
  /** A vehicle that is heard, never seen: it stays on streets away from the listener and moves along them. */
  private vehicle(kind: string, lines: P2[][], min: number, max: number, speed: number) {
    const e = this.ear
    for (let n = 0; n < 24; n++) {
      const l = pick(lines), i = Math.floor(rand(0, l.length - 1)), a = l[i], b = l[i + 1]; if (!b) continue; const u = Math.random(), p: P2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], d = Math.hypot(p[0] - e.x, p[1] - e.y); if (d < min || d > max) continue
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = Math.random() < 0.5 ? 1 : -1, v: P2 = [((b[0] - a[0]) / L) * speed * s, ((b[1] - a[1]) / L) * speed * s]; this.shot(kind, p[0], p[1], 1, kind === 'cars' ? rand(0.7, 1.15) : rand(0.8, 1.1), { rate: rand(0.92, 1.08), ref: 17, v }); return
    }
  }
  private choose(kind: string) { const n = SHOTS[kind].length, r = (this.recent[kind] ??= []); let i = 0; do i = Math.floor(Math.random() * n); while (r.includes(i)); r.push(i); if (r.length > Math.min(4, n - 1)) r.shift(); return i }
  private shot(kind: string, x: number, y: number, h: number, gain: number, o: { rate: number; ref: number; v?: P2 }) {
    const c = this.ctx!, b = this.sprites[kind]; if (!b || (this.busy[kind] ?? 0) >= 2) return
    const i = this.choose(kind), [at, len] = SHOTS[kind][i], s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = this.panner(o.ref, 1.1), t = c.currentTime + 0.05, d = Math.hypot(x - this.ear.x, y - this.ear.y), T = len / o.rate
    s.buffer = b; s.playbackRate.value = o.rate; f.type = 'lowpass'; f.frequency.value = 1400 + 15000 * Math.exp(-d / 60); g.gain.value = gain
    const v = o.v ?? [0, 0]; p.positionX.setValueAtTime(x - (v[0] * T) / 2, t); p.positionZ.setValueAtTime(-(y - (v[1] * T) / 2), t); p.positionY.value = h; if (o.v) { p.positionX.linearRampToValueAtTime(x + (v[0] * T) / 2, t + T); p.positionZ.linearRampToValueAtTime(-(y + (v[1] * T) / 2), t + T) }
    s.connect(f).connect(g).connect(p).connect(this.duck!); this.busy[kind] = (this.busy[kind] ?? 0) + 1; s.onended = () => { this.busy[kind]--; p.disconnect() }; s.start(t, at, len); this.state.shots.push({ kind, i, t, d }); if (this.state.shots.length > 200) this.state.shots.shift()
  }
  /** Own feet: a random recorded step for the ground underfoot. */
  step(surface: string, gait: Gait, left: boolean) { const k = gait === 'sprint' ? 0.62 : gait === 'run' ? 0.48 : gait === 'crouch' ? 0.1 : 0.27; this.foot(surface, k * rand(0.8, 1.12), left ? -0.12 : 0.12, rand(0.93, 1.07)) }
  land(surface: string, v: number) { const k = clamp(v / 5, 0.25, 1) * 0.75; this.foot(surface, k, -0.1, rand(0.82, 0.9)); this.foot(surface, k * 0.8, 0.12, rand(0.86, 0.96), 0.022) }
  jump(surface: string) { this.foot(surface, 0.24, 0, rand(1.02, 1.12)) }
  private foot(surface: string, gain: number, pan: number, rate: number, wait = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return
    const kind = surface === 'grass' ? 'grass' : surface === 'bed' || surface === 'tram' ? 'gravel' : 'stone', b = this.sprites[kind]; if (!b) return
    const [at, len] = SHOTS[kind][this.choose(kind)], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain * (kind === 'gravel' ? 0.6 : 1); p.pan.value = pan; f.type = 'lowpass'; f.frequency.value = rand(5200, 9000); s.connect(f).connect(g).connect(p).connect(this.duck!); s.start(c.currentTime + wait, at, len)
  }
  private motor?: { osc: OscillatorNode[]; f: BiquadFilterNode; g: GainNode; air: BiquadFilterNode; hiss: GainNode; screech: GainNode; jet: GainNode }
  /** The car's engine is made from oscillators and noise, no recording: `revs`, `gas`, `slip` and `boost` run from 0 to 1. */
  engine(on: boolean, revs = 0, gas = 0, speed = 0, slip = 0, boost = false) {
    const c = this.ctx; if (!c || !this.duck || c.state !== 'running') return; const t = c.currentTime
    if (!this.motor) {
      if (!on) return; const f = c.createBiquadFilter(), g = c.createGain(), bend = c.createWaveShaper(); f.type = 'lowpass'; f.Q.value = 1.1; g.gain.value = 0; bend.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.2)); f.connect(bend).connect(g).connect(this.duck)
      const osc = ([['sawtooth', 1, 0.34], ['sawtooth', 0.5, 0.36], ['square', 1.503, 0.1], ['triangle', 0.25, 0.4]] as const).map(([type, k, v]) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; a.gain.value = v; o.connect(a).connect(f); (o as OscillatorNode & { k: number }).k = k; o.start(); return o })
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.start(); osc.push(n as unknown as OscillatorNode)
      const band = (type: BiquadFilterType, hz: number, q: number) => { const e = c.createBiquadFilter(), v = c.createGain(); e.type = type; e.frequency.value = hz; e.Q.value = q; v.gain.value = 0; n.connect(e).connect(v).connect(this.duck!); return [e, v] as const }
      const [air, hiss] = band('lowpass', 500, 0.3), [, screech] = band('bandpass', 1150, 7), [, jet] = band('bandpass', 420, 0.8); this.motor = { osc, f, g, air, hiss, screech, jet }
    }
    const M = this.motor, hz = 46 + 175 * revs; for (const o of M.osc) { const k = (o as OscillatorNode & { k?: number }).k; if (k) o.frequency.setTargetAtTime(hz * k, t, 0.03) } M.f.frequency.setTargetAtTime(240 + 1500 * revs * (0.4 + 0.6 * gas) + (boost ? 700 : 0), t, 0.06); M.g.gain.setTargetAtTime(on ? 0.05 + 0.07 * revs + 0.05 * gas : 0, t, on ? 0.08 : 0.25)
    M.air.frequency.setTargetAtTime(300 + speed * 40, t, 0.2); M.hiss.gain.setTargetAtTime(on ? Math.min(0.13, speed * 0.0042) : 0, t, 0.2); M.screech.gain.setTargetAtTime(on ? slip * 0.32 : 0, t, 0.05); M.jet.gain.setTargetAtTime(on && boost ? 0.24 : 0, t, 0.08)
  }
  private shower?: { n: AudioBufferSourceNode; hiss: GainNode; patter: GainNode }
  /** Rain made from noise: a wide hiss from everywhere and a deeper patter close by. 0 to 1. */
  rain(k: number) {
    const c = this.ctx; if (!c || !this.duck || c.state !== 'running' || (!this.shower && k <= 0)) return
    if (!this.shower) {
      const b = c.createBuffer(2, c.sampleRate * 5, c.sampleRate); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); let drop = 0; for (let i = 0; i < d.length; i++) { if (Math.random() < 0.0016) drop = rand(0.4, 1.6); drop *= 0.9962; d[i] = (Math.random() * 2 - 1) * (0.42 + drop) } }
      const n = c.createBufferSource(); n.buffer = b; n.loop = true; const band = (type: BiquadFilterType, hz: number, q: number) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; n.connect(f).connect(g).connect(this.duck!); return g }; this.shower = { n, hiss: band('highpass', 2600, 0.4), patter: band('bandpass', 780, 0.5) }; n.start()
    }
    const t = c.currentTime; this.shower.hiss.gain.setTargetAtTime(k * 0.085, t, 0.6); this.shower.patter.gain.setTargetAtTime(k * k * 0.13, t, 0.6)
  }
  /** Multiplier of the wind, for the trainer. */ gale = 1
  private rumble?: AudioBuffer
  /** Thunder from noise: a crack when it is near, and a long roll. The noise is made only once, because a picture must not wait for it; each thunder gets its own course. */
  thunder(delay: number, near: number) {
    const c = this.ctx; if (!c || !this.duck || c.state !== 'running') return; const T = 4.5, t = c.currentTime + delay, N = 180
    if (!this.rumble) { const b = (this.rumble = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)), d = b.getChannelData(0); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * 0.05; d[i] = low * 2.6 } }
    const rolls = Array.from({ length: 6 }, () => [rand(0, 2.6), rand(0.3, 1)]), course = Float32Array.from({ length: N }, (_, i) => { const s = (i / (N - 1)) * T; let e = Math.exp(-s * 1.1) * 0.5; for (const [at, k] of rolls) if (s > at) e += k * Math.exp(-(s - at) * 2.6) * Math.min(1, (s - at) * 12); return e * Math.min(1, s * 60, (T - s) * 2) * (0.35 + 0.5 * near) })
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.rumble; n.loop = true; f.type = 'lowpass'; f.frequency.value = 160 + 1100 * near * near; g.gain.value = 0; g.gain.setValueCurveAtTime(course, t, T); n.connect(f).connect(g).connect(this.duck); n.start(t, rand(0, 2)); n.stop(t + T + 0.05)
  }
  /** Metal against something solid. */
  crash(v: number) {
    const c = this.ctx; if (!c || !this.duck || c.state !== 'running') return; const t = c.currentTime, k = clamp(v / 14, 0.12, 1), b = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 13)
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), q = c.createGain(); n.buffer = b; f.type = 'lowpass'; f.frequency.value = 900 + 2600 * k; g.gain.value = 0.55 * k; n.connect(f).connect(g).connect(this.duck); n.start(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.2); q.gain.setValueAtTime(0.6 * k, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(q).connect(this.duck); o.start(); o.stop(t + 0.3)
  }
  /** Sound steps back behind the pause menu instead of being cut. */
  pause(on: boolean) { if (this.ctx && this.duck) this.duck.gain.setTargetAtTime(on ? 0.22 : 1, this.ctx.currentTime, on ? 0.25 : 0.5) }
  setVolume(v: number) { this.volume = v; if (this.ctx && this.out && this.city) this.out.gain.setTargetAtTime(v * LOUD, this.ctx.currentTime, 0.1) }
  hidden(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()) }
  get debug() { return { ctx: this.ctx, out: this.out, beds: Object.fromEntries([...Object.entries(this.beds), ...this.roads.map((r, i) => [`road${i}`, r.bed] as const), ...(this.water ? [['water', this.water.bed] as const] : [])]), sprites: Object.keys(this.sprites) } }
  dispose() {
    const c = this.ctx; this.ctx = undefined; if (!c) return; this.motor?.osc.forEach((o) => o.stop()); this.motor = undefined; this.shower?.n.stop(); this.shower = undefined; const all = [...Object.values(this.beds), ...this.roads.map((r) => r.bed), ...(this.water ? [this.water.bed] : [])]; this.out?.gain.setTargetAtTime(0, c.currentTime, 0.12); this.city = undefined
    setTimeout(() => { all.forEach((b) => b.dispose()); void c.close() }, 600)
  }
}
