import type { SkyName, TrainerApi, TrainerState, View, WeatherName } from '../sim/trainer-types'
import { weatherOf } from '../sim/weather'
/** The trainer's pages as plain data, so the menu can be tested without a browser. */
export type PageId = 'root' | 'player' | 'camera' | 'car' | 'teleport' | 'weather' | 'world' | 'gfx' | 'test'
export interface Row {
  id: string; label: string; note: string
  /** Opens another page. */ page?: PageId
  /** State of an on/off box. */ on?: boolean
  /** Text between the two arrows of a selector. */ value?: string
  /** Small text at the right end. */ tail?: string
  /** Has to be pressed twice. */ confirm?: boolean
  /** Left (-1) and right (1). */ change?(d: 1 | -1): void
  /** Enter. A returned text is shown in the description bar for a moment. */ run?(): string | void | Promise<string | void>
}
export const TITLES: Record<PageId, string> = { root: 'Főmenü', player: 'Játékos', camera: 'Kamera', car: 'Autó', teleport: 'Teleport', weather: 'Időjárás és napszak', world: 'Világ', gfx: 'Grafika', test: 'Tesztelés' }
export const VIEWS: [View, string][] = [['first', 'Belső'], ['close', 'Külső'], ['far', 'Külső, távoli'], ['front', 'Szemből'], ['top', 'Madártávlat']]
const SKIES: [SkyName, string][] = [['golden', 'Alacsony nap'], ['morning', 'Reggel'], ['day', 'Délután'], ['sunset', 'Naplemente'], ['night', 'Éjszaka']]
const WEATHERS: [WeatherName, string][] = [['after', 'Eső után'], ['clear', 'Derült'], ['cloudy', 'Borult'], ['drizzle', 'Szemerkélő eső'], ['rain', 'Eső'], ['storm', 'Zivatar'], ['mist', 'Köd']]
/** 17.5 as 17:30. */
export const clock = (h: number) => { const m = Math.floor(h * 60 + 0.01) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` }
/** The next full half hour, round the day. */
export const halfHour = (h: number, d: 1 | -1) => { const v = d > 0 ? Math.floor(h * 2 + 1.001) : Math.ceil(h * 2 - 1.001); return ((v + 48) % 48) / 2 }
const percent = (zero: string) => (v: number) => (v ? `${Math.round(v * 100)}%` : zero)
const copy = async (text: string, done: string) => { try { await navigator.clipboard.writeText(text); return done } catch { return 'A böngésző nem engedte a másolást.' } }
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
    { id: 'player', label: 'Játékos', note: 'Repülés, sebesség, ugrás, falak.', page: 'player' }, { id: 'camera', label: 'Kamera', note: 'Belső és külső nézet, látószög.', page: 'camera' }, { id: 'car', label: 'Autó', note: 'Odahívás, beszállás, motorerő, tapadás.', page: 'car' },
    { id: 'teleport', label: 'Teleport', note: 'Ugrás a térkép bármelyik nevezetes pontjára.', page: 'teleport' }, { id: 'weather', label: 'Időjárás és napszak', note: 'Kész időjárások, óra, felhő, eső, szél, vihar.', page: 'weather' },
    { id: 'world', label: 'Világ', note: 'Idő sebessége, megállítás, házak, fák, madarak.', page: 'world' }, { id: 'gfx', label: 'Grafika', note: 'A kép részei egyenként kikapcsolhatók.', page: 'gfx' },
    { id: 'test', label: 'Tesztelés', note: 'Sebességmérés, hibajelentés, adatok, felfedezések.', page: 'test' }, { id: 'reset', label: 'Minden vissza alaphelyzetbe', note: 'Kikapcsol minden módosítást, és visszatesz a földre.', run: () => { t.reset(); return 'Minden alaphelyzetben.' } },
  ]
  if (page === 'player') return [
    toggle('fly', 'Repülés', 'Arra repülsz, amerre nézel, a falakon át is. Ugrás: fel, guggolás: le, sprint: háromszoros sebesség.'), number('flySpeed', 'Repülési sebesség', 'Sprinttel háromszor ennyi.', [2, 5, 10, 15, 20, 30, 45, 60, 90], (v) => `${v} m/s`),
    toggle('clip', 'Átmenés a falakon', 'Gyalog is átsétálsz mindenen.'), toggle('breath', 'Végtelen állóképesség', 'A sprint nem fáraszt ki.'),
    toggle('ragdoll', 'Rongybaba eséskor', 'Nagy zuhanás vagy autós karambol után a figura elterül.'), { id: 'flop', label: 'Összeesés most', note: 'Ugyanaz, mint a G billentyű.', run: () => (t.tumble(false) ? undefined : 'Most nem lehet elesni.') }, { id: 'throw', label: 'Kilövés a levegőbe', note: 'Nagy ívben eldobja a figurát arra, amerre nézel.', run: () => (t.tumble(true) ? undefined : 'Most nem lehet elesni.') },
    number('speed', 'Futási sebesség', 'Séta, futás és sprint szorzója.', FACTORS, times), number('jump', 'Ugrás ereje', 'Az elrugaszkodás szorzója.', FACTORS, times), number('gravity', 'Gravitáció', 'Kisebb értéknél lassabban esel vissza.', [0.1, ...FACTORS.slice(0, 7)], times),
  ]
  if (page === 'camera') return [
    { id: 'view', label: 'Nézet', note: 'A V billentyű a menü nélkül is váltja.', value: VIEWS.find((v) => v[0] === s.view)?.[1], change: (d) => t.set('view', cycle(VIEWS, s.view, d)) },
    number('fov', 'Látószög', 'Eltérés a megszokott látószögtől.', [-40, -30, -20, -10, 0, 10, 20, 30, 40], (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}°`), toggle('body', 'Saját test', 'Kikapcsolva a figurád láthatatlan.'), toggle('hud', 'Kijelző', 'Térkép, jelzések és feliratok a képen. Ez a menü mindig látszik.'),
  ]
  if (page === 'car') return [
    { id: 'fetch', label: 'Autó ide', note: 'Az autót eléd teszi, bárhol vagy a városban.', run: () => (t.car(false) ? 'Itt az autó.' : 'Most nem lehet: vezetsz, futam megy, vagy nincs hely.') }, { id: 'sit', label: 'Beülés az autóba', note: 'Odahívja az autót, és rögtön be is ültet.', run: () => (t.car(true) ? undefined : 'Most nem lehet: futam megy, vagy nincs hely.') },
    toggle('nitro', 'Végtelen nitró', 'A nitró sosem fogy el.'), number('power', 'Motorerő', 'A gyorsulás szorzója, a végsebesség is nő vele.', [0.5, 0.75, 1, 1.5, 2, 3], times), number('grip', 'Tapadás', 'Kisebb értéknél csúszik, nagyobbnál jobban fordul.', [0.25, 0.5, 0.75, 1, 1.5, 2], times),
  ]
  if (page === 'teleport') return [
    { id: 'target', label: 'A célponthoz', note: 'A képernyőn jelölt helyre vagy a következő kapuhoz.', run: () => (t.toTarget() ? undefined : 'Most nincs kijelölt célpont.') },
    { id: 'rise', label: 'Emelkedés 50 méterrel', note: 'Bekapcsolja a repülést is.', run: () => t.rise(50) }, { id: 'land', label: 'Le a földre', note: 'Kikapcsolja a repülést, és szabad helyre tesz le.', run: () => t.land() },
    { id: 'save', label: 'Hely mentése', note: 'Megjegyzi, hol állsz és merre nézel.', run: () => { t.savePosition(); return 'A hely elmentve.' } }, { id: 'load', label: 'Vissza a mentett helyre', note: t.saved ? 'Az utoljára elmentett helyre visz.' : 'Még nincs elmentett hely.', run: () => (t.loadPosition() ? undefined : 'Előbb ments el egy helyet.') },
    ...t.places.map((p): Row => ({ id: `to:${p.id}`, label: p.name, note: p.high ? 'Magas pont, bekapcsolja a repülést.' : 'Odatesz a hely elé.', tail: p.high ? 'magasból' : undefined, run: () => t.teleport(p.id) })),
  ]
  if (page === 'weather') { const mix = weatherOf(s), turn = (d: 1 | -1) => t.weather(mix ? cycle(WEATHERS, mix, d) : 'after'); return [
    { id: 'mix', label: 'Időjárás', note: 'Egyszerre állítja a felhőt, az esőt, a párát, a vizes utat, a szelet és a vihart.', value: WEATHERS.find((v) => v[0] === mix)?.[1] ?? 'egyéni', change: turn },
    { id: 'sky', label: 'Napszak', note: 'A nap állása és a fények színe. A felhőkép ugyanaz marad.', value: SKIES.find((v) => v[0] === s.sky)?.[1], change: (d) => t.set('sky', cycle(SKIES, s.sky, d)) },
    { id: 'clock', label: 'Pontos idő', note: 'Félóránként állítja a napot. A Napszak visszaáll a kész fényekre.', value: clock(t.info().hour), change: (d) => t.set('clock', halfHour(t.info().hour, d)) }, number('flow', 'Óra járása', 'Ennyi idő telik el a játék órája szerint egy másodperc alatt.', [0, 1, 5, 15, 30, 60], (v) => (v ? `${v} perc` : 'áll')),
    number('fog', 'Pára', 'A távoli dolgok elhalványulása.', [0, 0.5, 1, 2, 4, 8, 16], (v) => (v ? times(v) : 'nincs')), number('clouds', 'Felhőzet', 'Szürke esőfelhők, eső nélkül is.', [0, 0.25, 0.5, 0.75, 1], percent('nincs')), number('rain', 'Eső', 'Esőfelhők, hulló eső és nedves utak.', [0, 0.35, 0.65, 1], (v) => (!v ? 'nincs' : v < 0.5 ? 'szemerkél' : v < 0.8 ? 'esik' : 'zuhog')), number('wet', 'Nedves utak', 'Mennyi eső maradt az úton és a tereken.', [0, 0.5, 0.75, 1, 1.25], (v) => (v ? `${Math.round(v * 100)}%` : 'száraz')),
    number('wind', 'Szél', 'Dönti az esőt, fújja a füstöt és a lombokat.', [0, 0.5, 1, 2, 4], (v) => (v ? times(v) : 'szélcsend')), toggle('storm', 'Vihar', 'Időnként villámlik és dörög.'), { id: 'bolt', label: 'Villámlás most', note: 'Egy villám, utána a dörgés.', run: () => t.bolt() },
  ] }
  if (page === 'world') return [
    number('time', 'Idő sebessége', 'Lassítás vagy gyorsítás, a futam órája is követi.', [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3], times), toggle('frozen', 'Megállított világ', 'Eső, víz, füst, madarak és lombok megállnak, te mozoghatsz.'),
    toggle('houses', 'Házak', 'A környező épületek. Az ütközésük megmarad.'), toggle('trees', 'Fák és növények', 'Fák, sövények, virágok.'), toggle('birds', 'Madarak', 'A tér fölött köröző madarak.'),
  ]
  if (page === 'gfx') return [
    toggle('mirror', 'Tükröződés', 'A város tükörképe a vizes úton. Az egyik legdrágább rész.'), toggle('bloom', 'Ragyogás', 'A nagyon fényes dolgok körüli derengés.'), toggle('shadows', 'Árnyékok', 'A város és a figura árnyéka. Csak eltűnnek, gyorsabb nem lesz tőle.'), toggle('cull', 'Takart házak kihagyása', 'Kikapcsolva a házak mögötti rész is kirajzolódik. Ha így más a kép, a takarás hibás.'), toggle('detail', 'Teljes részletesség', 'Az apró részletek távolról is látszanak. Lassíthat.'),
  ]
  return [
    { id: 'bench', label: t.measuring ? 'Mérés folyamatban…' : 'Sebességmérés', note: 'Hat helyen megméri a képkocka idejét a mostani beállításokkal, aztán visszatesz.', run: async () => ((await t.measure()) ? 'Kész a mérés.' : 'Most nem lehet mérni: futam vagy mérés megy.') }, ...(t.bench.length ? [{ id: 'benchoff', label: 'Mérés eltüntetése', note: 'Leveszi a képről a mérés eredményét.', run: () => t.clearBench() }] : []),
    toggle('stats', 'Adatok kijelzése', 'Hely, sebesség, képkocka, leglassabb képkocka és háromszögek.'),
    { id: 'report', label: 'Hibajelentés másolása', note: 'Vágólapra teszi a helyet, a beállításokat, a gép adatait és a hibákat. Beillesztve elküldheted.', run: () => copy(t.report(), 'A hibajelentés a vágólapon van.') },
    { id: 'code', label: 'Ugrás a vágólapon lévő helyre', note: 'Egy korábbi hibajelentés helyére visz.', run: async () => { try { return t.goCode(await navigator.clipboard.readText()) ? 'Itt készült a hibajelentés.' : 'Nincs helykód a vágólapon.' } catch { return 'A böngésző nem engedte olvasni a vágólapot.' } } },
    { id: 'tour', label: 'Automata körberepülés', note: 'Végigrepül az összes helyen. Bármelyik mozgásgomb leállítja.', on: t.touring, change: () => t.tour(!t.touring), run: () => t.tour(!t.touring) },
    toggle('solids', 'Ütközések mutatása', 'Kirajzolja, minek mész neki, és min tudsz átugrani.'),
    { id: 'picture', label: 'Kép mentése', note: 'Letölti a mostani képet, feliratok nélkül.', run: () => { t.picture().catch((e) => console.error(e)); return 'A kép letöltése elindult.' } },
    { id: 'all', label: 'Minden hely felfedezése', note: 'Mindegyik helyet megtaláltnak jelöli.', run: () => { t.discoverAll(); return 'Minden hely megvan.' } }, { id: 'forget', label: 'Felfedezések törlése', note: 'Elölről kezdheted a felfedezést. A futamidők megmaradnak.', confirm: true, run: () => { t.forgetAll(); return 'A felfedezések törölve.' } },
  ]
}
