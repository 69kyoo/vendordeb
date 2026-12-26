import type { SkyName, TrainerApi, TrainerState, View } from '../sim/trainer-types'
/** The trainer's pages as plain data, so the menu can be tested without a browser. */
export type PageId = 'root' | 'player' | 'camera' | 'teleport' | 'world' | 'test'
export interface Row {
  id: string; label: string; note: string
  /** Opens another page. */ page?: PageId
  /** State of an on/off box. */ on?: boolean
  /** Text between the two arrows of a selector. */ value?: string
  /** Small text at the right end. */ tail?: string
  /** Has to be pressed twice. */ confirm?: boolean
  /** Left (-1) and right (1). */ change?(d: 1 | -1): void
  /** Enter. A returned text is shown in the description bar for a moment. */ run?(): string | void
}
export const TITLES: Record<PageId, string> = { root: 'Főmenü', player: 'Játékos', camera: 'Kamera', teleport: 'Teleport', world: 'Világ', test: 'Tesztelés' }
export const VIEWS: [View, string][] = [['first', 'Belső'], ['close', 'Külső'], ['far', 'Külső, távoli'], ['front', 'Szemből'], ['top', 'Madártávlat']]
const SKIES: [SkyName, string][] = [['golden', 'Alacsony nap'], ['morning', 'Reggel'], ['day', 'Délután'], ['sunset', 'Naplemente'], ['night', 'Éjszaka']]
const FACTORS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10], times = (v: number) => `${String(v).replace('.', ',')}×`
/** The next entry of a sorted list of numbers, stopping at both ends. */
export function step(list: number[], now: number, d: 1 | -1) { const l = d > 0 ? list.find((v) => v > now + 1e-6) : [...list].reverse().find((v) => v < now - 1e-6); return l ?? now }
/** The next entry of a list of names, going round. */
export function cycle<T>(list: [T, string][], now: T, d: 1 | -1): T { const i = list.findIndex((q) => q[0] === now); return list[(i + d + list.length) % list.length][0] }
/** First visible row, moved only as far as needed to show the selected one. */
export const scroll = (first: number, row: number, count: number, size: number) => Math.max(0, Math.min(count - size, Math.max(row - size + 1, Math.min(row, first))))

export function rows(page: PageId, t: TrainerApi): Row[] {
  const s = t.state
  const toggle = (k: { [K in keyof TrainerState]: TrainerState[K] extends boolean ? K : never }[keyof TrainerState], label: string, note: string): Row => ({ id: k, label, note, on: s[k], change: () => t.set(k, !s[k]), run: () => t.set(k, !s[k]) })
  const number = (k: { [K in keyof TrainerState]: TrainerState[K] extends number ? K : never }[keyof TrainerState], label: string, note: string, list: number[], text: (v: number) => string): Row => ({ id: k, label, note, value: text(s[k]), change: (d) => t.set(k, step(list, s[k], d)) })
  if (page === 'root') return [
    { id: 'player', label: 'Játékos', note: 'Repülés, sebesség, ugrás, falak.', page: 'player' }, { id: 'camera', label: 'Kamera', note: 'Belső és külső nézet, látószög.', page: 'camera' },
    { id: 'teleport', label: 'Teleport', note: 'Ugrás a térkép bármelyik nevezetes pontjára.', page: 'teleport' }, { id: 'world', label: 'Világ', note: 'Napszak, eső, pára, idő, rétegek.', page: 'world' },
    { id: 'test', label: 'Tesztelés', note: 'Körberepülés, ütközések, adatok, felfedezések.', page: 'test' }, { id: 'reset', label: 'Minden vissza alaphelyzetbe', note: 'Kikapcsol minden módosítást, és visszatesz a földre.', run: () => { t.reset(); return 'Minden alaphelyzetben.' } },
  ]
  if (page === 'player') return [
    toggle('fly', 'Repülés', 'Arra repülsz, amerre nézel, a falakon át is. Ugrás: fel, guggolás: le, sprint: háromszoros sebesség.'), number('flySpeed', 'Repülési sebesség', 'Sprinttel háromszor ennyi.', [2, 5, 10, 15, 20, 30, 45, 60, 90], (v) => `${v} m/s`),
    toggle('clip', 'Átmenés a falakon', 'Gyalog is átsétálsz mindenen.'), toggle('breath', 'Végtelen állóképesség', 'A sprint nem fáraszt ki.'),
    number('speed', 'Futási sebesség', 'Séta, futás és sprint szorzója.', FACTORS, times), number('jump', 'Ugrás ereje', 'Az elrugaszkodás szorzója.', FACTORS, times), number('gravity', 'Gravitáció', 'Kisebb értéknél lassabban esel vissza.', [0.1, ...FACTORS.slice(0, 7)], times),
  ]
  if (page === 'camera') return [
    { id: 'view', label: 'Nézet', note: 'A V billentyű a menü nélkül is váltja.', value: VIEWS.find((v) => v[0] === s.view)?.[1], change: (d) => t.set('view', cycle(VIEWS, s.view, d)) },
    number('fov', 'Látószög', 'Eltérés a megszokott látószögtől.', [-40, -30, -20, -10, 0, 10, 20, 30, 40], (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}°`), toggle('body', 'Saját test', 'Kikapcsolva a figurád láthatatlan.'), toggle('hud', 'Kijelző', 'Térkép, jelzések és feliratok a képen. Ez a menü mindig látszik.'),
  ]
  if (page === 'teleport') return [
    { id: 'target', label: 'A célponthoz', note: 'A képernyőn jelölt helyre vagy a következő kapuhoz.', run: () => (t.toTarget() ? undefined : 'Most nincs kijelölt célpont.') },
    { id: 'rise', label: 'Emelkedés 50 méterrel', note: 'Bekapcsolja a repülést is.', run: () => t.rise(50) }, { id: 'land', label: 'Le a földre', note: 'Kikapcsolja a repülést, és szabad helyre tesz le.', run: () => t.land() },
    { id: 'save', label: 'Hely mentése', note: 'Megjegyzi, hol állsz és merre nézel.', run: () => { t.savePosition(); return 'A hely elmentve.' } }, { id: 'load', label: 'Vissza a mentett helyre', note: t.saved ? 'Az utoljára elmentett helyre visz.' : 'Még nincs elmentett hely.', run: () => (t.loadPosition() ? undefined : 'Előbb ments el egy helyet.') },
    ...t.places.map((p): Row => ({ id: `to:${p.id}`, label: p.name, note: p.high ? 'Magas pont, bekapcsolja a repülést.' : 'Odatesz a hely elé.', tail: p.high ? 'magasból' : undefined, run: () => t.teleport(p.id) })),
  ]
  if (page === 'world') return [
    { id: 'sky', label: 'Napszak', note: 'A nap állása és a fények színe. A felhőkép ugyanaz marad.', value: SKIES.find((v) => v[0] === s.sky)?.[1], change: (d) => t.set('sky', cycle(SKIES, s.sky, d)) },
    number('fog', 'Pára', 'A távoli dolgok elhalványulása.', [0, 0.5, 1, 2, 4, 8, 16], (v) => (v ? times(v) : 'nincs')), number('rain', 'Eső', 'Esőfelhők, hulló eső és nedves utak.', [0, 0.35, 0.65, 1], (v) => (!v ? 'nincs' : v < 0.5 ? 'szemerkél' : v < 0.8 ? 'esik' : 'zuhog')), number('wet', 'Nedves utak', 'Mennyi eső maradt az úton és a tereken.', [0, 0.5, 0.75, 1, 1.25], (v) => (v ? `${Math.round(v * 100)}%` : 'száraz')), number('time', 'Idő sebessége', 'Lassítás vagy gyorsítás, a futam órája is követi.', [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3], times),
    toggle('houses', 'Házak', 'A környező épületek. Az ütközésük megmarad.'), toggle('trees', 'Fák és növények', 'Fák, sövények, virágok.'), toggle('birds', 'Madarak', 'A tér fölött köröző madarak.'),
  ]
  return [
    { id: 'tour', label: 'Automata körberepülés', note: 'Végigrepül az összes helyen. Bármelyik mozgásgomb leállítja.', on: t.touring, change: () => t.tour(!t.touring), run: () => t.tour(!t.touring) },
    toggle('solids', 'Ütközések mutatása', 'Kirajzolja, minek mész neki, és min tudsz átugrani.'), toggle('shadows', 'Árnyékok', 'A város és a figura árnyéka.'), toggle('detail', 'Teljes részletesség', 'Az apró részletek távolról is látszanak. Lassíthat.'), toggle('stats', 'Adatok kijelzése', 'Koordináták, sebesség, képkocka és háromszögek.'),
    { id: 'picture', label: 'Kép mentése', note: 'Letölti a mostani képet, feliratok nélkül.', run: () => { t.picture().catch((e) => console.error(e)); return 'A kép letöltése elindult.' } },
    { id: 'all', label: 'Minden hely felfedezése', note: 'Mind a tizenkét helyet megtaláltnak jelöli.', run: () => { t.discoverAll(); return 'Minden hely megvan.' } }, { id: 'forget', label: 'Felfedezések törlése', note: 'Elölről kezdheted a felfedezést. A futamidők megmaradnak.', confirm: true, run: () => { t.forgetAll(); return 'A felfedezések törölve.' } },
  ]
}
