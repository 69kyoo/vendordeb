import { useEffect, useRef, useState } from 'react'
import { keyName } from '../settings'
import type { Card, Gait, Keys, Prompt, Status } from '../sim/types'
const GAIT: Record<Gait, string> = { idle: '', walk: 'Séta', run: 'Futás', sprint: 'Sprint', crouch: 'Guggolás', air: 'Ugrás', sit: 'Pihenés' }

export function Guide({ keys: k, drag }: { keys: Keys; drag: boolean }) {
  const K = ({ c }: { c: string }) => <kbd>{keyName(c)}</kbd>
  return (
    <dl className="keys">
      <div><dt><K c={k.forward} /><K c={k.left} /><K c={k.back} /><K c={k.right} /></dt><dd>séta</dd></div>
      <div><dt><K c={k.sprint} /></dt><dd>sprint, amíg nyomod</dd></div>
      <div><dt><K c={k.run} /></dt><dd>futás be és ki</dd></div>
      <div><dt><K c={k.jump} /></dt><dd>ugrás</dd></div>
      <div><dt><K c={k.crouch} />{k.crouch === 'ControlLeft' && <kbd>C</kbd>}</dt><dd>guggolás</dd></div>
      <div><dt><kbd>Egér</kbd></dt><dd>{drag ? 'körülnézés lenyomott gombbal' : 'körülnézés'}</dd></div>
      <div><dt><kbd>Esc</kbd></dt><dd>szünet</dd></div>
    </dl>
  )
}

interface Props { credit: string; place: string; status: Status; prompt: Prompt | null; card: Card | null; edge: boolean; fps: number; dim: boolean; drag: boolean; keys: Keys; onCard(c: null): void }
export function Hud({ credit, place, status: s, prompt, card, edge, fps, dim, drag, keys, onCard }: Props) {
  const [guide, setGuide] = useState(true), [stats, setStats] = useState(false), [gait, setGait] = useState(''), [press, setPress] = useState(0), last = useRef<Prompt | null>(null), shut = useRef<Card | null>(null)
  if (prompt) last.current = prompt; if (card) shut.current = card
  const p = prompt ?? last.current, c = card ?? shut.current
  useEffect(() => {
    const t = setTimeout(() => setGuide(false), 12000), k = (e: KeyboardEvent) => { if (e.code === 'KeyH' && !Object.values(keys).includes('KeyH')) setGuide((g) => !g); if (e.code === 'F2') { e.preventDefault(); setStats((v) => !v) } if (e.code === keys.interact && !e.repeat) setPress((n) => n + 1) }
    window.addEventListener('keydown', k); return () => { clearTimeout(t); window.removeEventListener('keydown', k) }
  }, [keys])
  // the word follows a settled gait, so a single step or a kerb does not make it flicker
  useEffect(() => { const w = GAIT[s.gait], t = setTimeout(() => setGait(w), s.gait === 'air' ? 0 : w ? 140 : 700); return () => clearTimeout(t) }, [s.gait])
  useEffect(() => { if (!card) return; const t = setTimeout(() => onCard(null), 14000); return () => clearTimeout(t) }, [card, onCard])
  useEffect(() => { if (card && !prompt) { const t = setTimeout(() => onCard(null), 1500); return () => clearTimeout(t) } }, [card, prompt, onCard])
  const breath = s.stamina < 0.995 || s.tired
  return (
    <div className="hud" data-dim={dim}>
      <div className="status" key={place}>
        <p className="gait" data-on={Boolean(gait)}>{gait || '\u00a0'}</p>
        <div className="breath" data-on={breath} data-tired={s.tired} role="meter" aria-label="Állóképesség" aria-valuenow={Math.round(s.stamina * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${s.stamina})` }} /></div>
        {place && <p className="where">{place}</p>}
      </div>
      <i className="dot" data-on={Boolean(prompt) && s.gait !== 'sit'} />
      <p className="prompt" data-on={Boolean(prompt)} aria-live="polite">{p && <><kbd key={press} data-hit={press > 0}>{keyName(keys.interact)}</kbd><span>{p.verb}{p.name && <b>{p.name}</b>}</span></>}</p>
      <aside className="card" data-on={Boolean(card)}>{c && <><h3>{c.title}</h3>{c.lines.map((l) => <p key={l}>{l}</p>)}{c.note && <p className="note">{c.note}</p>}<p className="note">Adatok: OpenStreetMap</p></>}</aside>
      <p className="edge" data-on={edge}>Eddig tart a bejárható terület</p>
      <div className="guide" data-on={guide && !card}><Guide keys={keys} drag={drag} /><p><kbd>H</kbd> újra előhozza</p></div>
      {credit && <p className="credit">{credit}</p>}
      {stats && <p className="fps">{Math.round(fps)} FPS</p>}
    </div>
  )
}
