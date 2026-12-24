import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { N8AOPass } from 'n8ao'
import { Ambience } from './audio'
import { Body } from './body'
import { CollisionWorld } from './collision'
import { inPolygon, segDist, smoothLine } from './geo'
import { Game, landmarks, loadProgress, type GameEvent, type GameView, type Landmark } from './game'
import { Gates } from './gates'
import { Interactions } from './interact'
import { GroundMask } from './mask'
import { createMaterials, shared } from './materials'
import { Player } from './player'
import { BODY_LAYER, bodyLight, patchShadows } from './shadow'
import { createSky, SUN } from './sky'
import { createTiles, tilesEnabled } from './tiles'
import { buildBuildings } from './world/buildings'
import { buildChurch, churchWorld } from './world/church'
import { buildFurniture } from './world/furniture'
import { buildGround } from './world/ground'
import { buildKistemplom, buildMonuments, MODEL_NAMES, parseModel, type Models } from './world/monuments'
import { Birds } from './world/birds'
import { Vegetation } from './world/vegetation'
import type { Card, CityData, P2, Prompt, Settings, Status } from './types'

export interface Hooks { progress(p: number, label: string): void; lock(locked: boolean): void; place(name: string): void; status(s: Status): void; prompt(p: Prompt | null): void; card(c: Card | null): void; game(v: GameView): void; event(e: GameEvent | { type: 'slide' | 'vault' }): void; edge(on: boolean): void; fps(v: number): void; credit(text: string): void }
/** On the axis of the main portal, 50 m out, looking at the church. */
export const START: P2 = churchWorld(1.5, 50), START_YAW = Math.atan2(0.347, 0.938), START_PITCH = 0.17
const PROFILE = { low: { ratio: 0.8, shadow: 2048, half: 95 }, medium: { ratio: 1, shadow: 4096, half: 140 }, high: { ratio: 1.25, shadow: 8192, half: 190 } }
const frame = () => new Promise<void>((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r() }) })

export class Simulator {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(66, 1, 0.08, 4000); readonly audio = new Ambience(); body?: Body; actions?: Interactions
  readonly renderer: THREE.WebGLRenderer; readonly world = new CollisionWorld(); player!: Player; game!: Game; readonly gates = new Gates()
  private composer?: EffectComposer; private ao?: any; private smaa?: SMAAPass; private sun = new THREE.DirectionalLight('#fff0d8', 3.7); private shadowAt = new THREE.Vector3(1e9, 0, 0)
  private city!: CityData; private mask!: GroundMask; private veg!: Vegetation; private birds!: Birds; private updates: ((t: number) => void)[] = []; private raf = 0; private last = 0; private time = 0
  private intro?: { t: number; dur: number; done: () => void }; private ro: ResizeObserver; private disposed = false; private acc = 0; private frames = 0; private me = bodyLight(); private sent = ''; private spot = ''; private spotFor = 0; private shown = ''; private promptId = ''; private wide = 66; private slow = 0; private scale = 1; private placeT = 0; private cleanup: (() => void)[] = []
  constructor(private host: HTMLElement, private settings: Settings, private hooks: Hooks) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: settings.quality === 'low', powerPreference: 'high-performance' }))
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; patchShadows(); this.camera.layers.enable(BODY_LAYER); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.info.autoReset = false
    host.appendChild(r.domElement); this.scene.fog = new THREE.FogExp2('#b9c9d8', 0.00125); this.scene.environmentIntensity = 1.35
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host)
    const lock = () => { if (this.locked()) this.drag = false; this.changed() }, esc = (e: KeyboardEvent) => { if (this.intro && !e.repeat) this.skipIntro(); if (e.code === 'Escape' && this.drag) this.setDrag(false) }
    const use = (e: KeyboardEvent) => { if (!e.repeat && this.active() && this.player?.enabled && this.player.action(e.code) === 'interact') this.interact() }, hide = () => this.audio.hidden(document.hidden)
    document.addEventListener('pointerlockchange', lock); window.addEventListener('keydown', esc); window.addEventListener('keydown', use); document.addEventListener('visibilitychange', hide); const skip = () => this.skipIntro(); host.addEventListener('pointerdown', skip); this.cleanup.push(() => host.removeEventListener('pointerdown', skip))
    this.cleanup.push(() => { document.removeEventListener('pointerlockchange', lock); window.removeEventListener('keydown', esc); window.removeEventListener('keydown', use); document.removeEventListener('visibilitychange', hide) })
  }
  locked = () => document.pointerLockElement === this.host
  /** Fallback where the browser refuses pointer lock (embedded views): look around by dragging. */
  private drag = false
  active = () => this.locked() || this.drag
  setDrag(on: boolean) { this.drag = on; this.host.style.cursor = on ? 'grab' : ''; this.changed() }
  private changed() { if (!this.active()) this.player?.release(); if (this.player?.enabled) this.audio.pause(!this.active()); this.hooks.lock(this.active()) }
  /** E key: does what the prompt on screen offers. */
  interact() { const p = this.player; if (p.seat) { p.standUp(); return } const t = this.actions?.find(p.pos, p.yaw) && this.actions.current; if (!t) return; const c = t.run(); this.hooks.card(c ?? null) }
  /** Back to the starting point without loading the city again. */
  restart() { if (this.game.mode !== 'free') this.game.leave(); this.home() }
  /** Puts the player on the start line of a timed run and begins the countdown. */
  startRun(id: string) {
    const r = this.game.start(id); if (!r) return; const [a, b] = r.points; this.home(); this.player.place(a, Math.atan2(a[0] - b[0], b[1] - a[1]), 0.02); this.player.frozen = true
  }
  leaveRun() { this.player.frozen = false; this.game.leave() }
  /** What the radar and the on-screen marker need, read once per frame. */
  view() { const P = this.player; return { x: P.pos[0], y: P.pos[1], yaw: P.yaw, speed: P.speed, time: this.game.time, target: this.game.target(P.pos) } }
  /** Screen position of a map point, 0..1. */
  project(x: number, y: number, h: number) { const v = this.pv.set(x, h, -y).project(this.camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind: v.z > 1 } }
  private pv = new THREE.Vector3(); get map() { return this.city } get places(): Landmark[] { return this.game.places }
  private home() { this.player.frozen = false; this.player.reset(); this.player.place(START, START_YAW, START_PITCH); this.veg.update(this.camera.position); this.shadowAt.set(1e9, 0, 0); this.shown = this.spot = this.promptId = this.sent = ''; this.placeT = 1; this.hooks.card(null); this.hooks.prompt(null) }
  /** Loads everything and reports real progress: finished downloads plus finished build steps. */
  async load() {
    const mgr = new THREE.LoadingManager(), files = { done: 0, total: 1 }, STEPS = tilesEnabled() ? 21 : 20; let step = 0, shaders = 0, label = 'Térképadatok letöltése', best = 0
    const report = () => { best = Math.max(best, (0.35 * files.done) / Math.max(files.total, 110) + (0.3 * step) / STEPS + 0.35 * shaders); this.hooks.progress(Math.min(0.995, best), label) }
    const next = async (l: string) => { step++; label = l; report(); await frame(); if (this.disposed) throw new Error('disposed') }
    const errors: string[] = []; mgr.onProgress = (_, d, t) => { files.done = d; files.total = t; report() }; mgr.onError = (u) => errors.push(u)
    const texturesReady = new Promise<void>((r) => (mgr.onLoad = () => r()))
    const get = async (u: string) => { mgr.itemStart(u); try { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return await r.arrayBuffer() } finally { mgr.itemEnd(u) } }
    mgr.itemStart('scene'); report()
    const [cb, rb, ...mb] = await Promise.all([get('data/city.json'), get('data/roofs.bin'), ...MODEL_NAMES.map((n) => get(`models/${n}.bin`))])
    const c = (this.city = JSON.parse(new TextDecoder().decode(cb)) as CityData), roofs = new Float32Array(rb); c.tracks = c.tracks.map(smoothLine)
    const models: Models = Object.fromEntries(MODEL_NAMES.map((n, i) => [n, parseModel(mb[i])]))
    await next('Anyagok és fények előkészítése'); const M = createMaterials(mgr, this.renderer).all; const sky = await createSky(mgr, this.renderer, this.scene); this.cleanup.push(sky.dispose); this.updates.push(() => sky.sky.position.copy(this.camera.position))
    this.mask = new GroundMask(c)
    await next('Burkolatok és sínek lefektetése'); this.scene.add(buildGround(c, this.mask, M)); const far = new THREE.Mesh(new THREE.CircleGeometry(2500, 48), new THREE.MeshStandardMaterial({ color: '#8b8f7c', roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -0.35; const bed = new THREE.Mesh(new THREE.CircleGeometry(640, 48), new THREE.MeshStandardMaterial({ color: '#4d463e', roughness: 1 })); bed.rotation.x = -Math.PI / 2; bed.position.y = -0.14; this.scene.add(far, bed)
    await next('Házak felépítése'); const houses = buildBuildings(c, roofs, M); this.scene.add(houses); const kis = buildKistemplom(M); this.scene.add(kis.group)
    await next('Nagytemplom felépítése'); this.scene.add(buildChurch(c, roofs, M))
    await next('Szobrok és szökőkút'); const mon = buildMonuments(c, models, M); this.scene.add(mon.group); this.updates.push(mon.update)
    await next('Lámpák, padok, táblák'); const fur = buildFurniture(c, this.mask, M); this.scene.add(fur.group)
    this.veg = new Vegetation(c, this.mask, this.settings.quality); this.scene.add(this.veg.group); for (const _ of this.veg.generate(this.settings.quality)) await next('Fák ültetése')
    this.birds = new Birds(); this.scene.add(this.birds.group)
    await next('A sétáló alakja'); this.body = await Body.load(mgr, this.ground); this.scene.add(this.body.group)
    // collision
    const W = this.world; for (const b of c.buildings) { W.addPolygon(b.p); b.holes?.forEach((h) => W.addPolygon(h)) } W.addPolygon(c.church); W.addPolygon(kis.wall); mon.walls.forEach((w) => W.addPolygon(w)); c.beds.forEach((b) => W.addBarrier(b, 0.8, true))
    for (const [set, h] of [[c.fences, 1.4], [c.hedges, 1.12]] as const) for (const l of set) for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) < 90) W.addBarrier([l[i], l[i + 1]], h)
    for (const [x, y, a] of c.furniture.bench) { const u = [Math.cos(a + Math.PI / 2), Math.sin(a + Math.PI / 2)], w = [Math.sin(a + Math.PI / 2), -Math.cos(a + Math.PI / 2)]; W.addPolygon([[-0.9, -0.2], [0.9, -0.2], [0.9, 0.3], [-0.9, 0.3]].map(([k, o]) => [x + u[0] * k + w[0] * o, y + u[1] * k + w[1] * o] as P2), 0.47) }
    for (const s of [...mon.solids, ...fur.solids, ...this.veg.trunks]) W.addDisc(s.x, s.y, s.r); for (const u of [2.65, 7.85, 13.15, 15.72, 21.9]) for (const k of [-1, 1]) W.addDisc(...churchWorld(k * u, 0.1), 1)
    W.bounds = { x0: -330, x1: 330, y0: -400, y1: 330 }
    this.player = new Player(this.camera, W, this.ground, () => this.settings, this.active, (e) => this.locked() || (this.drag && (e.buttons & 1) === 1 && e.target instanceof HTMLCanvasElement)); this.player.onStep = (g, l) => this.audio.step(this.mask.at(...this.player.pos), g, l); this.player.onLand = (v) => this.audio.land(this.mask.at(...this.player.pos), v); this.player.onJump = () => this.audio.jump(this.mask.at(...this.player.pos)); this.player.place(START, START_YAW, START_PITCH)
    this.game = new Game(landmarks(c, churchWorld(0, 6)), loadProgress(), this.hooks.game, (e) => { if (e.type === 'go') this.player.frozen = false; this.hooks.event(e) }); this.hooks.game(this.game.view()); this.player.onSlide = (on) => { if (on) this.hooks.event({ type: 'slide' }) }; this.player.onVault = () => { this.audio.jump(this.mask.at(...this.player.pos)); this.hooks.event({ type: 'vault' }) }; this.scene.add(this.gates.group)
    this.actions = new Interactions(c, churchWorld(0, 6), (x, y, yaw) => this.player.sitOn({ x, y, yaw })); this.sun.castShadow = true; this.sun.shadow.autoUpdate = false; this.sun.shadow.camera.layers.set(0); this.sun.shadow.camera.layers.enable(2); this.sun.shadow.bias = -0.00035; this.sun.shadow.normalBias = 0.06; this.scene.add(this.sun, this.sun.target, this.me.light, this.me.light.target)
    if (tilesEnabled()) try { await next('3D Tiles réteg csatlakoztatása'); const t = await createTiles(this.camera, this.renderer); this.scene.add(t.group); houses.visible = false; this.updates.push(t.update); const ct = setInterval(() => this.hooks.credit(t.attribution()), 2000); this.cleanup.push(() => clearInterval(ct)); this.cleanup.push(t.dispose) } catch (e) { console.warn('A 3D Tiles réteg nem érhető el, marad a saját rekonstrukció.', e) }
    await next('Textúrák betöltése'); mgr.itemEnd('scene'); await texturesReady; if (errors.length) console.warn('Hiányzó fájlok:', errors)
    await next('Árnyalók fordítása'); this.applyQuality(); this.resize(); this.tick(0)
    // compile for the render target that is really used, otherwise every shader would be built twice
    const R = this.renderer; R.setRenderTarget(this.ao?.beautyRenderTarget ?? null); const ready = R.compileAsync(this.scene, this.camera); R.setRenderTarget(null)
    const watch = setInterval(() => { const l = R.info.programs ?? []; shaders = l.length ? l.filter((q: any) => q.isReady()).length / l.length : 0; report() }, 120)
    try { await ready } finally { clearInterval(watch) } shaders = 1; report()
    // upload textures in small groups so the first seconds of walking do not stutter
    const tex = new Set<THREE.Texture>(); for (const m of [...Object.values(M), ...this.body.materials]) for (const v of Object.values(m)) if (v instanceof THREE.Texture) tex.add(v); let i = 0; for (const t of tex) { this.renderer.initTexture(t); if (++i % 8 === 0) await frame() }
    await next('Első képkocka'); this.render(0.016); this.audio.open(c, [-18.3, -62]); this.hooks.progress(1, 'Kész')
  }
  /** Church terrace steps, otherwise street level. */
  private ground = (x: number, y: number) => {
    if (Math.abs(x + 15) < 45 && Math.abs(y - 75) < 45) { const p = this.city.church; let d = Infinity; for (let i = 0; i < p.length; i++) d = Math.min(d, segDist(x, y, p[i], p[(i + 1) % p.length])[0]); if (d < 2.7) return 0.6; if (d < 3.9) return 0.6 - Math.ceil((d - 2.7) / 0.4) * 0.15 }
    return this.mask.at(x, y) === 'road' ? -0.1 : 0
  }
  setSettings(s: Settings) { const q = s.quality !== this.settings.quality; this.settings = { ...s }; this.audio.setVolume(s.volume); if (q && this.player) { this.scale = 1; this.applyQuality(); this.resize() } }
  private applyQuality() {
    const q = this.settings.quality, P = PROFILE[q], s = this.sun.shadow, max = Math.min(P.shadow, this.renderer.capabilities.maxTextureSize); s.mapSize.set(max, max); s.map?.dispose(); s.map = null as any
    const c = s.camera; c.left = c.bottom = -P.half; c.right = c.top = P.half; c.near = 10; c.far = 620; c.updateProjectionMatrix(); this.shadowAt.set(1e9, 0, 0)
    this.composer?.dispose(); this.composer = undefined; this.ao = undefined
    if (q !== 'low') {
      const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType })
      this.composer = new EffectComposer(this.renderer, rt); this.ao = new N8AOPass(this.scene, this.camera, w, h); const a = this.ao.configuration; a.aoRadius = 1.6; a.distanceFalloff = 1; a.intensity = 2.6; a.gammaCorrection = false; a.halfRes = q === 'medium'; a.color = new THREE.Color('#0b0d12'); this.ao.setQualityMode(q === 'high' ? 'Medium' : 'Low')
      if (this.ao.beautyRenderTarget) this.ao.beautyRenderTarget.samples = 4 // smooths wires, leaves and mouldings
      this.composer.addPass(this.ao); this.composer.addPass(new OutputPass()); this.smaa = new SMAAPass(); this.composer.addPass(this.smaa)
    }
  }
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio, PROFILE[this.settings.quality].ratio) * this.scale; this.camera.aspect = w / h; this.camera.fov = this.wide = w / h < 1 ? 78 : 66; this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h); this.renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'; this.composer?.setPixelRatio(ratio); this.composer?.setSize(w, h)
  }
  start() { this.last = performance.now(); const loop = (t: number) => { if (this.disposed) return; this.raf = requestAnimationFrame(loop); const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; this.render(dt); this.measure(dt) }; this.raf = requestAnimationFrame(loop) }
  /** Camera descends from above the square into the walker's eyes. */
  playIntro(dur = 6.5) { this.player.enabled = false; return new Promise<void>((done) => { this.intro = { t: 0, dur, done } }) }
  skipIntro() { if (this.intro && this.intro.t > 0.4) this.intro.t = Math.max(this.intro.t, this.intro.dur - 0.05) }
  private walk = 0; private walked = 0
  private render(dt: number) { this.time += dt; this.tick(dt); this.renderer.info.reset(); if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera) }
  private tick(dt: number) {
    shared.time.value = this.time; const P = this.player, held = !this.active() && (this.game.mode === 'count' || this.game.mode === 'run'); P.update(held ? 0 : dt); if (P.enabled && !held) { this.game.update(P.pos, dt); this.walk += Math.max(0, P.distance - this.walked); this.walked = P.distance; if (this.walk > 100) { this.game.walked(this.walk); this.walk = 0 } }
    this.gates.update(this.game.route, this.game.next, this.game.mode === 'count' || this.game.mode === 'run', dt, this.time); const fov = this.wide + P.kick; if (Math.abs(fov - this.camera.fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    if (this.body) { this.body.update(P, dt); this.body.group.visible = !this.intro; this.me.follow(this.body.group.position) }
    if (this.intro) {
      const I = this.intro; I.t += dt; const k = Math.min(1, I.t / I.dur), e = k * k * k * (k * (k * 6 - 15) + 10), cam = this.camera, end = cam.position.clone(), qe = cam.quaternion.clone()
      const [x, y] = churchWorld(24, 92), a = new THREE.Vector3(x, 17, -y), [mx, my] = churchWorld(13, 66), m = new THREE.Vector3(mx, 5, -my), u = 1 - e; cam.position.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(m, 2 * u * e).addScaledVector(end, e * e)
      const [cx, cy] = churchWorld(0, 0), look = new THREE.Object3D(); look.position.copy(cam.position); const mt = new THREE.Matrix4().lookAt(cam.position, new THREE.Vector3(cx, 19 - 5 * e, -cy), new THREE.Vector3(0, 1, 0)); look.quaternion.setFromRotationMatrix(mt); cam.quaternion.copy(look.quaternion).slerp(qe, Math.max(0, (e - 0.55) / 0.45) ** 2)
      if (k >= 1) { this.intro = undefined; this.player.enabled = true; I.done() }
    }
    const p = this.camera.position; this.updates.forEach((f) => f(this.time)); this.birds.update(this.time); this.veg.update(p)
    if (Math.hypot(p.x - this.shadowAt.x, p.z - this.shadowAt.z) > 14) { this.shadowAt.copy(p); this.updateShadow(p) }
    this.renderer.shadowMap.needsUpdate = true; this.audio.update({ x: p.x, y: -p.z, h: p.y, yaw: P.yaw }, dt)
    // HUD: only what changed. A place counts once the walker has been there for a moment, so its name does not flicker at borders.
    const st = { gait: P.gait, stamina: Math.round(P.stamina * 50) / 50, tired: P.tired, running: P.running }, k = `${st.gait}${st.stamina}${st.tired}${st.running}`; if (k !== this.sent) { this.sent = k; this.hooks.status(st) }
    this.placeT += dt; if (this.placeT > 0.12) {
      this.placeT = 0; const [x, y] = P.pos, n = this.placeName(x, y), b = this.world.bounds; if (n !== this.spot) { this.spot = n; this.spotFor = 0 } else this.spotFor += 0.12; if (this.shown !== this.spot && (this.spotFor > 0.9 || !this.shown)) { this.shown = this.spot; this.hooks.place(this.shown) }
      this.hooks.edge(x < b.x0 + 4 || x > b.x1 - 4 || y < b.y0 + 4 || y > b.y1 - 4)
      const q = !P.enabled ? undefined : P.seat ? { id: 'stand', verb: 'Felállok', name: '' } : this.game.mode === 'count' || this.game.mode === 'run' ? undefined : this.actions?.find(P.pos, P.yaw); if ((q?.id ?? '') !== this.promptId) { this.promptId = q?.id ?? ''; this.hooks.prompt(q ?? null) }
    }
  }
  private updateShadow(p: THREE.Vector3) {
    const s = this.sun, half = PROFILE[this.settings.quality].half, f = new THREE.Vector3(); this.camera.getWorldDirection(f); s.target.position.set(p.x + f.x * half * 0.25, 0, p.z + f.z * half * 0.25)
    s.position.copy(s.target.position).addScaledVector(SUN, 320); s.updateMatrixWorld(); s.target.updateMatrixWorld(); s.shadow.needsUpdate = true
  }
  private placeName(x: number, y: number) {
    for (const [n, r] of this.city.squares) if (inPolygon(x, y, r[0])) return n
    let best = 16, name = ''; for (const [n, l] of this.city.streets) for (let i = 0; i + 1 < l.length; i++) { const d = segDist(x, y, l[i], l[i + 1])[0]; if (d < best) { best = d; name = n } } return name
  }
  /** Lowers the render resolution when the machine cannot keep up, instead of letting the frame rate collapse. */
  private measure(dt: number) {
    this.acc += dt; this.frames++; if (this.acc < 1) return
    const fps = this.frames / this.acc; this.acc = this.frames = 0; this.hooks.fps(fps); if (document.hidden || !document.hasFocus() || this.intro) { this.slow = 0; return } // background tabs are throttled by the browser
    this.slow = fps < 42 ? this.slow + 1 : 0; if (this.slow >= 4 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.15); this.slow = 0; this.resize() }
  }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cleanup.forEach((f) => f()); this.player?.dispose(); this.audio.dispose(); this.composer?.dispose()
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const k of m.material ? [m.material].flat() : []) { for (const v of Object.values(k)) if (v instanceof THREE.Texture) v.dispose(); k.dispose() } }); if (this.walk) this.game.walked(this.walk); this.renderer.dispose(); this.renderer.domElement.remove()
  }
}
