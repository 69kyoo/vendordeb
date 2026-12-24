import type { Quality, Settings } from '../sim/types'
import { Guide } from './Hud'
const Q: [Quality, string][] = [['low', 'Alacsony'], ['medium', 'Közepes'], ['high', 'Magas']]
export function Pause({ drag, settings: s, onChange, onResume, onCredits, onQuit }: { drag: boolean; settings: Settings; onChange(s: Settings): void; onResume(): void; onCredits(): void; onQuit(): void }) {
  return (
    <section className="pause" role="dialog" aria-label="Szünet" onClick={(e) => { if (e.target === e.currentTarget) onResume() }}>
      <div className="panel">
        <h2>Szünet</h2>
        <button className="play small" onClick={onResume} autoFocus>Séta folytatása</button>
        <label><span>Egérérzékenység <output>{s.sensitivity.toFixed(1).replace('.', ',')}</output></span><input type="range" min="0.2" max="3" step="0.1" value={s.sensitivity} onChange={(e) => onChange({ ...s, sensitivity: +e.target.value })} /></label>
        <label><span>Hangerő <output>{Math.round(s.volume * 100)}%</output></span><input type="range" min="0" max="1" step="0.05" value={s.volume} onChange={(e) => onChange({ ...s, volume: +e.target.value })} /></label>
        <fieldset><legend>Képminőség</legend>{Q.map(([k, t]) => <label key={k}><input type="radio" name="q" checked={s.quality === k} onChange={() => onChange({ ...s, quality: k })} /><span>{t}</span></label>)}</fieldset>
        <label className="check"><input type="checkbox" checked={s.invertY} onChange={(e) => onChange({ ...s, invertY: e.target.checked })} /><span>Fordított függőleges egérmozgás</span></label>
        <Guide drag={drag} />
        <div className="links"><button className="text" onClick={onCredits}>Források és licencek</button><button className="text" onClick={onQuit}>Kilépés a kezdőlapra</button></div>
      </div>
    </section>
  )
}
