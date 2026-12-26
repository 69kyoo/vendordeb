import { useEffect, useRef, useState, type RefObject } from 'react'
import { keyName } from '../settings'
import type { Simulator } from '../sim/Simulator'
import { clock, type GameEvent, type GameView } from '../sim/game'
import type { Card, Gait, Keys, Prompt, Status } from '../sim/types'
import { Radar, REACH } from './Radar'
import { MEDAL } from './Routes'
import { useTrainer } from './Trainer'
const GAIT: Record<Gait, string> = { idle: '', walk: 'Séta', run: 'Futás', sprint: 'Sprint', crouch: 'Guggolás', air: 'Ugrás', sit: 'Pihenés', slide: 'Csúszás', vault: 'Átugrás', fly: 'Repülés', drive: 'Vezetés', limp: '' }

export function Guide({ keys: k, drag, car }: { keys: Keys; drag: boolean; car?: boolean }) {
  const K = ({ c }: { c: string }) => <kbd>{keyName(c)}</kbd>
  if (car) return (
    <dl className="keys">
      <div><dt><K c={k.forward} /><K c={k.back} /></dt><dd>gáz, fék és tolatás</dd></div>
      <div><dt><K c={k.left} /><K c={k.right} /></dt><dd>kormány</dd></div>
      <div><dt><K c={k.jump} /></dt><dd>kézifék</dd></div>
      <div><dt><K c={k.sprint} /></dt><dd>nitró</dd></div>
      <div><dt><kbd>V</kbd></dt><dd>nézetváltás</dd></div>
      <div><dt><K c={k.interact} /></dt><dd>kiszállás, ha az autó áll</dd></div>
    </dl>
  )
  return (
    <dl className="keys">
      <div><dt><K c={k.forward} /><K c={k.left} /><K c={k.back} /><K c={k.right} /></dt><dd>mozgás</dd></div>
      <div><dt><K c={k.sprint} /></dt><dd>sprint</dd></div>
      <div><dt><K c={k.jump} /></dt><dd>ugrás, átugrás</dd></div>
      <div><dt><K c={k.crouch} /></dt><dd>guggolás, sprintből csúszás</dd></div>
      <div><dt><K c={k.run} /></dt><dd>séta vagy futás</dd></div>
      <div><dt><kbd>G</kbd></dt><dd>összeesés, nyomva tartva fekszel</dd></div>
      <div><dt><kbd>V</kbd></dt><dd>nézetváltás</dd></div>
      <div><dt><kbd>M</kbd></dt><dd>térkép, kattintásra útpont</dd></div>
      <div><dt><K c="KeyZ" /></dt><dd>radar mérete</dd></div>
      <div><dt><kbd>F4</kbd></dt><dd>trainer</dd></div>
      <div><dt><kbd>Esc</kbd></dt><dd>{drag ? 'szünet (nézelődés lenyomott gombbal)' : 'szünet'}</dd></div>
    </dl>
  )
}
/** The diamond that hangs over the next goal, pinned to the screen edge when the goal is out of sight. */
function Marker({ sim, game }: { sim: RefObject<Simulator | null>; game: GameView }) {
  const el = useRef<HTMLDivElement>(null), out = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0; const loop = () => {
      raf = requestAnimationFrame(loop); const s = sim.current, e = el.current; if (!s?.map || !e) return; const v = s.view(), t = v.target; e.hidden = !t; if (!t) return
      const d = Math.hypot(t.x - v.x, t.y - v.y), p = s.project(t.x, t.y, t.name ? 4 : 5.4); let x = p.x - 0.5, y = p.y - 0.5; if (p.behind) { x = -x; y = Math.abs(y) + 0.5 }
      const k = Math.max(Math.abs(x) / 0.44, Math.abs(y) / 0.36, 1), off = p.behind || k > 1; if (off) { x /= k; y /= k } else y = Math.max(-0.36, y)
      e.style.transform = `translate(${((x + 0.5) * innerWidth).toFixed(1)}px, ${((y + 0.5) * innerHeight).toFixed(1)}px)`; e.dataset.off = String(off); e.style.opacity = String(t.name ? Math.min(1, Math.max(0, (d - 8) / 10)) : 1); e.dataset.own = String(Boolean(v.waypoint) && t === v.waypoint); const m = `${Math.round(t === v.waypoint ? Math.max(d, v.left) : d)} m`; if (out.current!.textContent !== m) out.current!.textContent = m
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [sim, game])
  return <div className="marker" ref={el}><i /><span ref={out} /></div>
}
function Clock({ sim }: { sim: RefObject<Simulator | null> }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { let raf = 0; const f = () => { raf = requestAnimationFrame(f); if (ref.current && sim.current) ref.current.textContent = clock(sim.current.game.time) }; f(); return () => cancelAnimationFrame(raf) }, [sim])
  return <b ref={ref} />
}
/** Speed and gear while driving. */
function Speed({ sim }: { sim: RefObject<Simulator | null> }) {
  const v = useRef<HTMLElement>(null), g = useRef<HTMLSpanElement>(null)
  useEffect(() => { let raf = 0; const f = () => { raf = requestAnimationFrame(f); const c = sim.current?.view().car; if (!c || !v.current || !g.current) return; const n = String(Math.round(c.kmh)), s = c.u < -0.3 ? 'R' : String(c.gear); if (v.current.textContent !== n) v.current.textContent = n; if (g.current.textContent !== s) g.current.textContent = s; v.current.parentElement!.dataset.nitro = String(c.boosting) }; f(); return () => cancelAnimationFrame(raf) }, [sim])
  return <div className="speed" aria-hidden="true"><b ref={v}>0</b><p>km/h<span ref={g}>1</span></p></div>
}
const sign = (d: number) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}`

interface Props { sim: RefObject<Simulator | null>; game: GameView; banner: { id: number; e: GameEvent } | null; onMap(): void; onAgain(): void; onLeave(): void; credit: string; place: string; status: Status; prompt: Prompt | null; card: Card | null; edge: boolean; fps: number; dim: boolean; drag: boolean; keys: Keys; onCard(c: null): void }
export function Hud({ sim, game, banner, onMap, onAgain, onLeave, credit, place, status: s, prompt, card, edge, fps, dim, drag, keys, onCard }: Props) {
  const [guide, setGuide] = useState(true), [stats, setStats] = useState(false), [gait, setGait] = useState(''), [press, setPress] = useState(0), [reach, setReach] = useState(0), last = useRef<Prompt | null>(null), shut = useRef<Card | null>(null)
  if (prompt) last.current = prompt; if (card) shut.current = card
  const p = prompt ?? last.current, c = card ?? shut.current, racing = game.mode === 'count' || game.mode === 'run', R = game.result, cheats = useTrainer(sim)?.state
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || dim) return; const free = (code: string) => e.code === code && !Object.values(keys).includes(code)
      if (free('KeyH')) setGuide((g) => !g); if (e.code === 'F2') { e.preventDefault(); setStats((v) => !v) } if (free('KeyM')) onMap(); if (free('KeyZ')) setReach((n) => (n + 1) % REACH.length); if (e.code === keys.interact) setPress((n) => n + 1)
      if (game.mode !== 'free' && free('KeyT')) onAgain(); if (game.mode === 'done' && e.code === 'Enter') onLeave()
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [keys, dim, game.mode, onMap, onAgain, onLeave])
  useEffect(() => { const t = setTimeout(() => setGuide(false), 11000); return () => clearTimeout(t) }, [])
  const driving = s.gait === 'drive'; useEffect(() => { if (!driving) return; setGuide(true); const t = setTimeout(() => setGuide(false), 9000); return () => clearTimeout(t) }, [driving])
  // the word follows a settled gait, so a single step or a kerb does not make it flicker
  useEffect(() => { const w = GAIT[s.gait], t = setTimeout(() => setGait(w), ['air', 'slide', 'vault'].includes(s.gait) ? 0 : w ? 140 : 700); return () => clearTimeout(t) }, [s.gait])
  useEffect(() => { if (!card) return; const t = setTimeout(() => onCard(null), 14000); return () => clearTimeout(t) }, [card, onCard])
  useEffect(() => { if (card && !prompt) { const t = setTimeout(() => onCard(null), 1500); return () => clearTimeout(t) } }, [card, prompt, onCard])
  const e = banner?.e
  return (
    <div className="hud" data-dim={dim} data-off={cheats?.hud === false}>
      <Marker sim={sim} game={game} />
      <div className="corner">
        <div className="chart" data-reach={REACH[reach]}><Radar sim={sim} game={game} zoom={REACH[reach]} />
          <div className="breath" data-tired={s.tired} role="meter" aria-label={s.gait === 'drive' ? 'Nitró' : 'Állóképesség'} data-nitro={s.gait === 'drive'} aria-valuenow={Math.round(s.stamina * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${s.stamina})` }} /></div></div>
        <div className="status">
          {place && <p className="where" key={place}>{place}</p>}
          <p className="gait">{s.tired ? 'Kifulladtál' : gait || '\u00a0'}</p>
        </div>
      </div>
      {s.gait === 'drive' && <Speed sim={sim} />}
      {racing && <div className="timer"><Clock sim={sim} /><p>{game.next} / {game.total} kapu{game.delta !== undefined && <span key={game.next} data-ahead={game.delta < 0}>{sign(game.delta)}</span>}</p></div>}
      {game.mode === 'count' && <p className="count" key={game.count}>{game.count}</p>}
      {e?.type === 'go' && game.mode === 'run' && <p className="count go" key={banner!.id}>Rajt!</p>}
      {e?.type === 'found' && <div className="banner" key={banner!.id} role="status"><p>Felfedezted</p><h2>{e.name}</h2><span>{e.n} / {e.of} hely</span></div>}
      {e?.type === 'arrive' && <div className="banner" key={banner!.id} role="status"><p>Megérkeztél</p>{e.name && <h2>{e.name}</h2>}</div>}
      {game.mode === 'done' && R && <div className="result" role="status">
        <h2>{R.record ? 'Új rekord' : 'Beértél'}</h2><p className="time">{clock(R.time)}</p>
        {R.practice ? <p className="best">Trainerrel futottál, ez az idő nem számít.</p> : <p className="best"><i className="medal" data-m={R.medal} />{R.medal ? `${MEDAL[R.medal]}érem` : 'Most nincs érem'}{R.previous !== undefined && <span data-ahead={R.time < R.previous}>{sign(R.time - R.previous)}</span>}</p>}
        <p className="acts"><span><kbd>T</kbd> újra</span><span><kbd>Enter</kbd> szabad játék</span></p>
      </div>}
      {s.gait !== 'drive' && <i className="dot" data-on={Boolean(prompt) && s.gait !== 'sit'} data-outside={cheats ? cheats.view !== 'first' : false} />}
      <p className="prompt" data-on={Boolean(prompt)} aria-live="polite">{p && <><kbd key={press} data-hit={press > 0}>{keyName(keys.interact)}</kbd><span>{p.verb}{p.name && <b>{p.name}</b>}</span></>}</p>
      <aside className="card" data-on={Boolean(card)}>{c && <><h3>{c.title}</h3>{c.lines.map((l) => <p key={l}>{l}</p>)}{c.note && <p className="note">{c.note}</p>}<p className="note">Adatok: OpenStreetMap</p></>}</aside>
      <p className="edge" data-on={edge}>Eddig tart a bejárható terület</p>
      <div className="guide" data-on={guide && !card && game.mode !== 'done'}><Guide keys={keys} drag={drag} car={s.gait === 'drive'} /><p><kbd>H</kbd> irányítás mutatása</p></div>
      {credit && <p className="credit">{credit}</p>}
      {stats && <p className="fps">{Math.round(fps)} FPS</p>}
    </div>
  )
}
