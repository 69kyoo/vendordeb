import { useEffect, useState } from 'react'
import { KEYS, bind, keyName } from '../settings'
import type { Action, Quality, Settings } from '../sim/types'
const Q: [Quality, string][] = [['low', 'Alacsony'], ['medium', 'Közepes'], ['high', 'Magas']]
const ACTIONS: [Action, string][] = [['forward', 'Előre'], ['back', 'Hátra'], ['left', 'Balra'], ['right', 'Jobbra'], ['sprint', 'Sprint'], ['run', 'Séta vagy futás'], ['jump', 'Ugrás és átugrás'], ['crouch', 'Guggolás és csúszás'], ['interact', 'Használat']]
const TABS = [['control', 'Irányítás'], ['picture', 'Kép'], ['sound', 'Hang']] as const
const dec = (n: number, d = 1) => n.toFixed(d).replace('.', ',')
const Slide = ({ label, out, ...r }: { label: string; out: string; value: number; min: number; max: number; step: number; onChange(v: number): void }) => <label><span>{label}<output>{out}</output></span><input type="range" min={r.min} max={r.max} step={r.step} value={r.value} onChange={(e) => r.onChange(+e.target.value)} /></label>
const fullscreen = async () => { if (document.fullscreenElement) { await document.exitFullscreen(); return } await document.documentElement.requestFullscreen(); await (navigator as any).keyboard?.lock?.(['ControlLeft', 'KeyW', 'KeyT', 'KeyN', 'AltLeft', 'Tab']).catch(() => undefined) }

/** Settings, shared by the main menu and the pause menu. */
export function Options({ settings: s, onChange }: { settings: Settings; onChange(s: Settings): void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('control'), [wait, setWait] = useState<Action | null>(null), [full, setFull] = useState(Boolean(document.fullscreenElement))
  useEffect(() => { const f = () => setFull(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  useEffect(() => {
    if (!wait) return
    const k = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') onChange({ ...s, keys: bind(s.keys, wait, e.code) }); setWait(null) }
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true)
  }, [wait, s, onChange])
  return (
      <div className="options">
        <div className="tabs" role="tablist">{TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
        {tab === 'control' && <>
          <Slide label="Egérérzékenység" out={dec(s.sensitivity)} value={s.sensitivity} min={0.2} max={3} step={0.1} onChange={(v) => onChange({ ...s, sensitivity: v })} />
          <Slide label="Egérmozgás simítása" out={s.smoothing ? `${Math.round(s.smoothing * 100)}%` : 'nincs'} value={s.smoothing} min={0} max={1} step={0.05} onChange={(v) => onChange({ ...s, smoothing: v })} />
          <label className="check"><input type="checkbox" checked={s.invertY} onChange={(e) => onChange({ ...s, invertY: e.target.checked })} /><span>Fordított függőleges egérmozgás</span></label>
          <div className="binds">{ACTIONS.map(([a, t]) => <button key={a} data-wait={wait === a} onClick={(e) => { e.currentTarget.blur(); setWait(wait === a ? null : a) }}><span>{t}</span><kbd>{wait === a ? 'Nyomj egy gombot' : keyName(s.keys[a])}</kbd></button>)}</div>
          <button className="text" onClick={() => onChange({ ...s, keys: { ...KEYS } })}>Eredeti billentyűk visszaállítása</button>
          <p className="note">A nyilak mindig működnek, a Ctrl pedig guggolásra is jó. Ablakban viszont a Ctrl+W bezárja a lapot, ezért a Ctrl csak teljes képernyőn ajánlott.</p>
        </>}
        {tab === 'picture' && <>
          <fieldset><legend>Képminőség</legend>{Q.map(([k, t]) => <label key={k}><input type="radio" name="q" checked={s.quality === k} onChange={() => onChange({ ...s, quality: k })} /><span>{t}</span></label>)}</fieldset>
          <Slide label="Kameramozgás" out={s.headBob ? `${Math.round(s.headBob * 100)}%` : 'nincs'} value={s.headBob} min={0} max={1} step={0.05} onChange={(v) => onChange({ ...s, headBob: v })} />
          <Slide label="Mozgási elmosás" out={s.quality === 'low' ? 'csak közepestől' : s.blur ? `${Math.round(s.blur * 100)}%` : 'nincs'} value={s.blur} min={0} max={1} step={0.05} onChange={(v) => onChange({ ...s, blur: v })} />
          <label className="check"><input type="checkbox" checked={full} onChange={() => void fullscreen().catch(() => undefined)} /><span>Teljes képernyő</span></label>
        </>}
        {tab === 'sound' && <Slide label="Hangerő" out={`${Math.round(s.volume * 100)}%`} value={s.volume} min={0} max={1} step={0.05} onChange={(v) => onChange({ ...s, volume: v })} />}
      </div>
  )
}
