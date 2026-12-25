import { useCallback, useEffect, useRef, useState } from 'react'
import type { Simulator } from './sim/Simulator'
import type { GameEvent, GameView } from './sim/game'
import { sfx, sfxVolume } from './ui/sfx'
import type { Card, Prompt, Settings, Status } from './sim/types'
import { Landing } from './landing/Landing'
import { bitmap } from './ui/atlas'
import { Credits } from './ui/Credits'
import { Hud } from './ui/Hud'
import { MapScreen } from './ui/MapScreen'
import { Loading } from './ui/Loading'
import { Pause } from './ui/Pause'
import { Trainer } from './ui/Trainer'
import { loadSettings, saveSettings } from './settings'

type Phase = 'landing' | 'leaving' | 'loading' | 'intro' | 'walking' | 'error'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const FREE: GameView = { mode: 'free', next: 1, total: 0, count: 0, found: [] }
const CALM: Status = { gait: 'idle', stamina: 1, tired: false, running: false }
/** Phones cannot play without a mouse and keyboard: they see the menu at once and download the city only if asked to. */
const HANDHELD = matchMedia('(hover: none) and (pointer: coarse)').matches && !location.search.includes('view=')
const hasWebGL = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')) } catch { return false } }

export function App() {
  const host = useRef<HTMLDivElement>(null), sim = useRef<Simulator | null>(null), run = useRef(0)
  const [phase, setPhase] = useState<Phase>(HANDHELD ? 'landing' : 'loading'), [curtain, setCurtain] = useState(!HANDHELD), [progress, setProgress] = useState({ p: 0, label: 'Előkészítés' }), [locked, setLocked] = useState(false), [alive, setAlive] = useState(false)
  const [settings, setSettings] = useState<Settings>(loadSettings), [credits, setCredits] = useState(false), [place, setPlace] = useState(''), [fps, setFps] = useState(0), [credit, setCredit] = useState(''), [error, setError] = useState('')

  const [drag, setDrag] = useState(false), [status, setStatus] = useState<Status>(CALM), [prompt, setPrompt] = useState<Prompt | null>(null), [card, setCard] = useState<Card | null>(null), [edge, setEdge] = useState(false), refused = useRef(false), [game, setGame] = useState<GameView>(FREE), [banner, setBanner] = useState<{ id: number; e: GameEvent } | null>(null), [map, setMap] = useState(false), [trainer, setTrainer] = useState(false), [film, setFilm] = useState(true)
  const event = useCallback((e: GameEvent | { type: 'slide' | 'vault' | 'rise' | 'dive' | 'enter' }) => {
    if (e.type === 'slide' || e.type === 'vault' || e.type === 'rise' || e.type === 'dive' || e.type === 'enter') { sfx(e.type); return }
    const g = e as GameEvent; if (e.type === 'mark') { sfx(e.on ? 'gate' : 'back'); return }
    sfx(e.type === 'arrive' ? 'finish' : e.type === 'finish' && e.record ? 'record' : e.type, e.type === 'gate' ? e.n : 0); setBanner((b) => ({ id: (b?.id ?? 0) + 1, e: g }))
  }, [])
  const live = useRef(settings); live.current = settings
  useEffect(() => sfxVolume(settings.volume), [settings.volume])
  // Chrome refuses a new capture for about a second after Esc, so the request is repeated. Embedded views never allow it: there we switch to dragging.
  const lock = useCallback((tries: unknown = 3) => {
    const left = typeof tries === 'number' ? tries : 3
    const fallback = () => { refused.current = true; setDrag(true); sim.current?.setDrag(true) }
    const failed = (e: unknown) => { if (sim.current?.locked()) return; if (left <= 0 || ['WrongDocumentError', 'NotSupportedError'].includes((e as Error)?.name)) fallback(); else setTimeout(() => lockRef.current(left - 1), 450) }
    if (refused.current) { fallback(); return }
    try { const r = host.current?.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(failed) } catch (e) { failed(e) }
  }, [])
  const lockRef = useRef(lock); lockRef.current = lock
  /** Brings the whole game into memory. The menu appears only after this, so starting to play takes no time. */
  const load = useCallback(async () => {
    const id = ++run.current; sim.current?.dispose(); sim.current = null; setPhase('loading'); setCurtain(true); setAlive(false); setProgress({ p: 0, label: 'Előkészítés' }); let s: Simulator | undefined
    try {
      if (!hasWebGL()) throw new Error('webgl')
      const mod = await import('./sim/Simulator'); if (id !== run.current) return
      const on = <T,>(f: (v: T) => void) => (v: T) => { if (id === run.current) f(v) }
      s = new mod.Simulator(host.current!, live.current, { progress: (p, label) => { if (id === run.current) setProgress({ p, label }) }, lock: on(setLocked), place: on(setPlace), status: on(setStatus), prompt: on(setPrompt), card: on(setCard), game: on(setGame), event, edge: on(setEdge), fps: on(setFps), credit: on(setCredit) }); sim.current = s
      s.audio.volume = live.current.volume; await s.load(); if (id !== run.current) return
      if (import.meta.env.DEV) { const g = s; (window as any).__sim = g; const { SUN } = await import('./sim/sky'), dev = await import('./dev'); if (id !== run.current) return; (window as any).__cap = (o: any) => dev.capture(g, SUN, o); if (dev.devView(g)) { g.wake(); g.start(); g.player.enabled = true; if (location.search.includes('live')) g.setDrag(true); setPhase('walking'); return } }
      bitmap(s.map) // the radar's picture, so that the arrival does not have to wait for it
      s.showcase(); setAlive(true); setFilm(true); setPhase('landing')
    } catch (e) {
      if (id !== run.current) return
      console.error(e); s?.dispose(); sim.current = null
      setError((e as Error).message === 'webgl' ? 'Ez a böngésző nem tud WebGL 2 grafikát megjeleníteni. Kapcsold be a hardveres gyorsítást, vagy próbáld meg a Chrome, az Edge vagy a Firefox friss kiadásával.' : 'A város betöltése megszakadt. Ellenőrizd az internetkapcsolatot, aztán indítsd újra.'); setPhase('error')
    }
  }, [event])
  const play = useCallback(async (route?: string) => {
    const s = sim.current, id = run.current; if (!s) { void load(); return } // the menu was opened after a failed start, or on a phone
    lock(); s.wake(); setPhase('leaving'); if (route) setFilm(false); await s.ready; if (id !== run.current) return
    let intro: Promise<void> | undefined; if (route) { s.startRun(route); s.player.enabled = true } else intro = s.playIntro()
    await wait(route ? 700 : 1150); if (id !== run.current) return; setPhase('intro')
    if (intro) await intro; else for (let i = 0; i < 40 && !s.active(); i++) await wait(40) // the browser may take a moment to hand over the mouse
    if (id !== run.current) return; setLocked(s.active()); setFilm(false); setPhase('walking')
  }, [lock, load])
  const change = useCallback((s: Settings) => { setSettings(s); saveSettings(s); sim.current?.setSettings(s) }, [])
  const quit = useCallback(() => { if (document.pointerLockElement) document.exitPointerLock(); sim.current?.rest(); setPhase('landing'); setFilm(true); setCurtain(false); setLocked(false); setPrompt(null); setCard(null); setPlace(''); setStatus(CALM); setGame(FREE); setBanner(null); setEdge(false); setMap(false); setTrainer(false) }, [])
  const restart = useCallback(() => { const s = sim.current; if (!s) return; setBanner(null); if (s.game.route && s.game.mode !== 'free') s.startRun(s.game.route.id); else s.restart(); lock() }, [lock])
  const race = useCallback((id: string) => { setBanner(null); setMap(false); sim.current?.startRun(id); lock() }, [lock]), leave = useCallback(() => { setBanner(null); sim.current?.leaveRun() }, [])
  /** The map needs the mouse, so the game pauses under it. */
  const openMap = useCallback(() => { setMap(true); if (document.pointerLockElement) document.exitPointerLock(); sim.current?.setDrag(false) }, []), resume = useCallback(() => { setMap(false); lock() }, [lock])
  // Ctrl is crouch: ask before an accidental Ctrl+W closes the tab in the middle of a walk
  useEffect(() => { if (phase !== 'walking' || !locked || import.meta.env.DEV) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f) }, [phase, locked])
  useEffect(() => { if (!HANDHELD) void load(); return () => { run.current++; sim.current?.dispose(); sim.current = null } }, [load])
  // the loading screen fades away over the menu, then it is removed
  useEffect(() => { if (!curtain || phase === 'loading' || phase === 'error') return; const t = setTimeout(() => setCurtain(false), 750); return () => clearTimeout(t) }, [curtain, phase])

  const showLanding = phase === 'landing' || phase === 'leaving', paused = phase === 'walking' && !locked
  return (
    <>
      <div ref={host} className="stage" data-on={phase !== 'loading' && phase !== 'error'} />
      {curtain && <Loading progress={progress.p} label={progress.label} done={phase !== 'loading' && phase !== 'error'} error={phase === 'error' ? error : ''} onRetry={() => void load()} onBack={quit} />}
      {showLanding && <Landing alive={alive} leaving={phase === 'leaving'} settings={settings} onChange={change} onPlay={play} onCredits={() => setCredits(true)} />}
      {alive && phase !== 'loading' && phase !== 'error' && <div className="cinema" data-film={film} data-mood={phase === 'landing' && film} data-burst={phase === 'leaving'}><i /></div>}
      {phase === 'intro' && <div className="arrival"><p><b>Kossuth tér</b><span>Debrecen</span></p><small>Bármelyik gomb: átugrás</small></div>}
      {phase === 'walking' && <Hud sim={sim} game={game} banner={banner} onMap={openMap} onAgain={restart} onLeave={leave} credit={credit} place={place} status={status} prompt={prompt} card={card} edge={edge} fps={fps} dim={paused} drag={drag} keys={settings.keys} onCard={setCard} />}
      {phase === 'walking' && <Trainer sim={sim} open={trainer} onOpen={setTrainer} paused={paused} fps={fps} keys={settings.keys} />}
      {paused && map && <MapScreen sim={sim} game={game} onBack={() => setMap(false)} onResume={resume} />}
      {paused && !map && !credits && <Pause settings={settings} onChange={change} game={game} onResume={() => lock()} onRestart={restart} onRace={race} onLeave={() => { leave(); lock() }} onMap={() => setMap(true)} onTrainer={() => { setTrainer(true); lock() }} onCredits={() => setCredits(true)} onQuit={quit} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </>
  )
}
