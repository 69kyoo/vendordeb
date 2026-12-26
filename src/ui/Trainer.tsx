import { useEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react'
import type { Simulator } from '../sim/Simulator'
import type { TrainerApi } from '../sim/trainer-types'
import type { Keys } from '../sim/types'
import { TITLES, clock, rows, scroll, type PageId, type Row } from './trainer-menu'
import { sfx } from './sfx'
import './trainer.css'
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right' | 'go' | 'back'> = { ArrowUp: 'up', Numpad8: 'up', ArrowDown: 'down', Numpad2: 'down', ArrowLeft: 'left', Numpad4: 'left', ArrowRight: 'right', Numpad6: 'right', Enter: 'go', NumpadEnter: 'go', Numpad5: 'go', Backspace: 'back', Numpad0: 'back' }
const LINE = 34
/** As many rows as fit between the top edge and the radar. */
const fit = () => { const pad = Math.max(16, Math.min(36, innerWidth * 0.02)), radar = Math.max(150, Math.min(230, innerWidth * 0.115)); return Math.max(3, Math.min(10, Math.floor((innerHeight - radar - pad * 3 - 172) / LINE))) }
/** The trainer of the running game; the component is drawn again whenever its state changes. */
export function useTrainer(sim: RefObject<Simulator | null>): TrainerApi | undefined {
  const [, again] = useReducer((n: number) => n + 1, 0), t = sim.current?.trainer; useEffect(() => t?.subscribe(again), [t]); return t
}
const num = (v: number, d = 1) => v.toFixed(d).replace('.', ',').replace('-', '−')
function Stats({ t, fps }: { t: TrainerApi; fps: number }) {
  const [i, set] = useState(() => t.info()); useEffect(() => { const k = setInterval(() => set(t.info()), 150); return () => clearInterval(k) }, [t])
  return <dl className="tr-stats">{[['X, Y', `${num(i.x)}, ${num(i.y)} m`], ['Magasság', `${num(i.h)} m`], ['Irány', `${Math.round(i.heading)}°`], ['Sebesség', `${num(i.speed)} m/s`], ['Képkocka', `${Math.round(fps)} FPS`], ['Leglassabb', `${num(i.worst)} ms`], ['Felbontás', `${Math.round(i.share * 100)}%`], ['Óra', clock(i.hour)], ['Rajzolás', `${i.calls}`], ['Háromszög', `${num(i.triangles / 1e6, 2)} millió`]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
}
function Results({ t }: { t: TrainerApi }) {
  return <section className="tr-bench" aria-live="polite"><h3>{t.measuring ? 'Mérés folyamatban…' : 'Sebességmérés'}</h3>{!t.measuring && <table><thead><tr><th>Hely</th><th>Átlag</th><th>Leglassabb</th><th>Rajzolás</th></tr></thead><tbody>{t.bench.map((b) => <tr key={b.name}><td>{b.name}</td><td>{num(b.ms)} ms</td><td>{num(b.worst)} ms</td><td>{b.calls}</td></tr>)}</tbody></table>}</section>
}
/** Mod menu in the manner of the old GTA trainers. Only its own keys are taken away from the game, so you keep walking and looking around while it is open. */
export function Trainer({ sim, open, onOpen, paused, fps, keys }: { sim: RefObject<Simulator | null>; open: boolean; onOpen(on: boolean): void; paused: boolean; fps: number; keys: Keys }) {
  const t = useTrainer(sim), [page, setPage] = useState<PageId>('root'), [at, setAt] = useState<Partial<Record<PageId, number>>>({}), [size, setSize] = useState(fit), [said, setSaid] = useState(''), [armed, setArmed] = useState(''), first = useRef<Partial<Record<PageId, number>>>({})
  const list = t ? rows(page, t) : [], row = Math.min(at[page] ?? 0, Math.max(0, list.length - 1)), n = Math.min(size, list.length), from = (first.current[page] = scroll(first.current[page] ?? 0, row, list.length, n)), now: Row | undefined = list[row]
  const go = (i: number) => { setAt((a) => ({ ...a, [page]: (i + list.length) % list.length })); setSaid(''); setArmed('') }
  const enter = (r: Row) => {
    setSaid('')
    if (r.page) { sfx('select'); setPage(r.page); setArmed(''); return }
    if (r.confirm && armed !== r.id) { sfx('move'); setArmed(r.id); return }
    setArmed(''); if (r.run) { sfx('select'); const a = r.run(); if (a instanceof Promise) a.then((v) => setSaid(v ?? ''), (e) => { console.error(e); setSaid('Nem sikerült.') }); else setSaid(a ?? '') } else if (r.change) { sfx('move'); r.change(1) }
  }
  const change = (r: Row, d: 1 | -1) => { if (r.change) { sfx('move'); r.change(d) } }
  const back = () => { sfx('back'); setSaid(''); setArmed(''); if (page === 'root') onOpen(false); else setPage('root') }
  const key = (e: KeyboardEvent) => {
    if (paused || !t) return
    if (e.code === 'F4' && !e.altKey && !e.ctrlKey && !Object.values(keys).includes('F4')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { sfx(open ? 'back' : 'select'); onOpen(!open) } return }
    const k = open && !e.ctrlKey && !e.altKey ? KEYS[e.code] : undefined; if (!k) return
    e.preventDefault(); e.stopImmediatePropagation(); if (!now) return
    if (k === 'up' || k === 'down') { sfx('move'); go(row + (k === 'up' ? -1 : 1)) } else if (k === 'left' || k === 'right') { if (now.on === undefined || !e.repeat) change(now, k === 'left' ? -1 : 1) } else if (!e.repeat) { if (k === 'go') enter(now); else back() }
  }
  const live = useRef(key); live.current = key
  useEffect(() => { const k = (e: KeyboardEvent) => live.current(e), r = () => setSize(fit()); window.addEventListener('keydown', k, true); window.addEventListener('resize', r); return () => { window.removeEventListener('keydown', k, true); window.removeEventListener('resize', r) } }, [])
  useEffect(() => { if (!said) return; const k = setTimeout(() => setSaid(''), 2600); return () => clearTimeout(k) }, [said])
  const shown = useMemo(() => Array.from({ length: n }, (_, i) => from + i), [n, from])
  if (!t || paused) return null
  return <>
    {t.state.stats && <Stats t={t} fps={fps} />}
    {(t.measuring || t.bench.length > 0) && <Results t={t} />}
    {open && <section className="trainer" aria-label="Trainer" onPointerDown={(e) => e.preventDefault()}>
      <h2>TRAINER</h2>
      <header>{page !== 'root' ? <button tabIndex={-1} onClick={back} aria-label="Vissza">‹</button> : null}<b>{TITLES[page]}</b><span>{row + 1} / {list.length}</span></header>
      <div role="menu">{shown.map((i) => { const r = list[i]; return (
        <div key={r.id} role={r.on === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={r.on} aria-current={i === row} className="tr-row" style={{ height: LINE }} onClick={() => { if (i !== row) { go(i); if (r.confirm) return } enter(r) }}>
          <span>{r.label}</span>
          {r.on !== undefined && <i className="tr-box" data-on={r.on} />}
          {r.value !== undefined && <em>{([-1, 1] as const).map((d) => <button key={d} tabIndex={-1} aria-label={d < 0 ? 'Előző' : 'Következő'} style={{ order: d }} onClick={(e) => { e.stopPropagation(); go(i); change(r, d) }}>{d < 0 ? '‹' : '›'}</button>)}<b>{r.value}</b></em>}
          {r.tail && <small>{r.tail}</small>}{r.page && <em>›</em>}
        </div>) })}</div>
      <footer aria-live="polite">{list.length > n && <i>{from > 0 ? '▲' : '△'} {from + n < list.length ? '▼' : '▽'}</i>}<p data-warn={Boolean(armed)}>{armed ? 'Biztos? Nyomd meg még egyszer.' : said || now?.note}</p></footer>
    </section>}
  </>
}
