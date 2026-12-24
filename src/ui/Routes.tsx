import { ROUTES, clock, loadProgress, medal, type Medal } from '../sim/game'
import { sfx } from './sfx'
export const MEDAL: Record<Exclude<Medal, ''>, string> = { gold: 'Arany', silver: 'Ezüst', bronze: 'Bronz' }
export function Routes({ onPick }: { onPick(id: string): void }) {
  const { best } = loadProgress()
  return (
    <div className="routes">
      <h2>Időfutam</h2>
      <p>Fuss át a fénykapukon. A saját legjobb időd ellen mész.</p>
      <ul>{ROUTES.map((r) => { const b = best[r.id], m = b && medal(r, b.time); return (
        <li key={r.id}><button onClick={() => { sfx('select'); onPick(r.id) }}>
          <b>{r.name}</b><span>{r.text}</span>
          <span className="best">{b ? <><i className="medal" data-m={m} />{m ? MEDAL[m] : 'Érem nélkül'}, {clock(b.time)}</> : 'Még nincs időd'}</span><span className="par">Arany: {clock(r.par[0]).slice(0, -3)}</span>
        </button></li>) })}</ul>
    </div>
  )
}
