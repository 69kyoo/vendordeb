import { useCallback, useEffect, useRef, useState } from 'react'
import type { Simulator } from './sim/Simulator'
import type { GameEvent, GameView } from './sim/game'
import { sfx, sfxVolume } from './ui/sfx'
import type { Card, Prompt, Settings, Status } from './sim/types'
import { Landing } from './landing/Landing'
import { Credits } from './ui/Credits'
import { Hud } from './ui/Hud'
import { Loading } from './ui/Loading'
import { Pause } from './ui/Pause'
import { Trainer } from './ui/Trainer'
import { loadSettings, saveSettings } from './settings'

type Phase = 'landing' | 'leaving' | 'loading' | 'intro' | 'walking' | 'error'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const FREE: GameView = { mode: 'free', next: 1, total: 0, count: 0, found: [] }
const CALM: Status = { gait: 'idle', stamina: 1, tired: false, running: false }
const hasWebGL = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')) } catch { return false } }

export function App() {
  const host = useRef<HTMLDivElement>(null), sim = useRef<Simulator | null>(null), run = useRef(0)
  const [phase, setPhase] = useState<Phase>('landing'), [progress, setProgress] = useState({ p: 0, label: 'Előkészítés' }), [locked, setLocked] = useState(false)
  const [settings, setSettings] = useState<Settings>(loadSettings), [credits, setCredits] = useState(false), [place, setPlace] = useState(''), [fps, setFps] = useState(0), [credit, setCredit] = useState(''), [error, setError] = useState('')

  const [drag, setDrag] = useState(false), [status, setStatus] = useState<Status>(CALM), [prompt, setPrompt] = useState<Prompt | null>(null), [card, setCard] = useState<Card | null>(null), [edge, setEdge] = useState(false), refused = useRef(false), [game, setGame] = useState<GameView>(FREE), [banner, setBanner] = useState<{ id: number; e: GameEvent } | null>(null), [map, setMap] = useState(false), [trainer, setTrainer] = useState(false)
  const event = useCallback((e: GameEvent | { type: 'slide' | 'vault' }) => {
    if (e.type === 'slide' || e.type === 'vault') { sfx(e.type); return }
    const g = e as GameEvent; sfx(e.type === 'finish' && e.record ? 'record' : e.type, e.type === 'gate' ? e.n : 0); setBanner((b) => ({ id: (b?.id ?? 0) + 1, e: g }))
  }, [])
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
  const play = useCallback(async (route?: string) => {
    const id = ++run.current
    lock(); setPhase('leaving'); setProgress({ p: 0, label: 'Előkészítés' })
    const [mod] = await Promise.all([import('./sim/Simulator').catch((e) => e as Error), wait(1100)])
    if (id !== run.current) return
    setPhase('loading')
    try {
      if (mod instanceof Error) throw mod
      if (!hasWebGL()) throw new Error('webgl')
      const s = new mod.Simulator(host.current!, settings, { progress: (p, label) => setProgress({ p, label }), lock: setLocked, place: setPlace, status: setStatus, prompt: setPrompt, card: setCard, game: setGame, event, edge: setEdge, fps: setFps, credit: setCredit }); sim.current = s
      s.audio.volume = settings.volume; s.audio.start()
      await s.load(); s.start(); await wait(350); if (refused.current && !s.locked()) s.setDrag(true); setLocked(s.active()); setPhase('intro')
      if (import.meta.env.DEV) { (window as any).__sim = s; const { SUN } = await import('./sim/sky'), dev = await import('./dev'); (window as any).__cap = (o: any) => dev.capture(s, SUN, o); if (dev.devView(s)) { s.player.enabled = true; if (location.search.includes('live')) s.setDrag(true); setPhase('walking'); return } }
      if (route) { s.startRun(route); s.player.enabled = true } else await s.playIntro(); setPhase('walking')
    } catch (e) {
      if (id !== run.current) return
      console.error(e); sim.current?.dispose(); sim.current = null; if (document.pointerLockElement) document.exitPointerLock()
      setError((e as Error).message === 'webgl' ? 'Ez a böngésző nem tud WebGL 2 grafikát megjeleníteni. Kapcsold be a hardveres gyorsítást, vagy próbáld meg a Chrome, az Edge vagy a Firefox friss kiadásával.' : 'A város betöltése megszakadt. Ellenőrizd az internetkapcsolatot, aztán indítsd újra.'); setPhase('error')
    }
  }, [lock, settings, event])
  const change = useCallback((s: Settings) => { setSettings(s); saveSettings(s); sim.current?.setSettings(s) }, [])
  const quit = useCallback(() => { run.current++; if (document.pointerLockElement) document.exitPointerLock(); sim.current?.dispose(); sim.current = null; setPhase('landing'); setLocked(false); setPrompt(null); setCard(null); setPlace(''); setStatus(CALM); setGame(FREE); setBanner(null); setMap(false); setTrainer(false) }, [])
  const restart = useCallback(() => { const s = sim.current; if (!s) return; setBanner(null); if (s.game.route && s.game.mode !== 'free') s.startRun(s.game.route.id); else s.restart(); lock() }, [lock])
  const race = useCallback((id: string) => { setBanner(null); setMap(false); sim.current?.startRun(id); lock() }, [lock]), leave = useCallback(() => { setBanner(null); sim.current?.leaveRun() }, [])
  const openMap = useCallback((on: boolean) => setMap(on), [])
  // Ctrl is crouch: ask before an accidental Ctrl+W closes the tab in the middle of a walk
  useEffect(() => { if (phase !== 'walking' || !locked || import.meta.env.DEV) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f) }, [phase, locked])
  useEffect(() => { if (import.meta.env.DEV && location.search.includes('view=')) void play() }, []) // eslint-disable-line
  useEffect(() => () => { run.current++; sim.current?.dispose(); sim.current = null }, [])

  const showLanding = phase === 'landing' || phase === 'leaving', paused = phase === 'walking' && !locked
  return (
    <>
      <div ref={host} className="stage" data-on={phase === 'intro' || phase === 'walking'} />
      {(phase === 'loading' || phase === 'leaving' || phase === 'intro' || phase === 'error') && <Loading progress={progress.p} label={progress.label} done={phase === 'intro'} error={phase === 'error' ? error : ''} onRetry={() => void play()} onBack={quit} />}
      {showLanding && <Landing leaving={phase === 'leaving'} settings={settings} onChange={change} onPlay={play} onCredits={() => setCredits(true)} />}
      {phase === 'walking' && <Hud sim={sim} game={game} banner={banner} map={map} onMap={openMap} onAgain={restart} onLeave={leave} credit={credit} place={place} status={status} prompt={prompt} card={card} edge={edge} fps={fps} dim={paused} drag={drag} keys={settings.keys} onCard={setCard} />}
      {phase === 'walking' && <Trainer sim={sim} open={trainer} onOpen={setTrainer} paused={paused} fps={fps} keys={settings.keys} />}
      {paused && !credits && <Pause settings={settings} onChange={change} game={game} onResume={() => lock()} onRestart={restart} onRace={race} onLeave={() => { leave(); lock() }} onMap={() => { setMap(true); lock() }} onTrainer={() => { setTrainer(true); lock() }} onCredits={() => setCredits(true)} onQuit={quit} />}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </>
  )
}
