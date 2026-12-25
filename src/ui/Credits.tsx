import { useEffect, useState } from 'react'
interface Credit { title: string; page: string; author: string; license: string; licenseUrl: string }
const CC = 'https://creativecommons.org/', IA = 'https://archive.org/details/', WC = 'https://commons.wikimedia.org/wiki/File:', PD: [string, string] = ['közkincs', CC + 'publicdomain/mark/1.0/']
const SOUNDS: [string, string, string, string, string?][] = [
  ['Park, Keszthely', IA + 'aporee_70916_82687', 'Piotrek Zyla', ...PD], ['Szökőkút, Budapest', IA + 'aporee_47789_54307', 'Santiago Cáceres', ...PD], ['Városi tér, Cseljabinszk', IA + 'aporee_47679_54189', 'kaiowass', ...PD],
  ['Károly körút, Budapest', IA + 'aporee_6208_7735', 'Frank Schulte', 'CC BY-SA 3.0', CC + 'licenses/by-sa/3.0/'], ['Villamos, Tours', IA + 'aporee_37651_43106', 'Vincent Duseigne', 'CC BY 3.0', CC + 'licenses/by/3.0/'],
  ['Autók, Brüsszel', IA + 'aporee_72940_85161', 'Flavien Gillié', ...PD], ['Verebek, Brüsszel', IA + 'aporee_71526_83445', 'Flavien Gillié', ...PD], ['Feketerigó', IA + 'aporee_21611_84862', 'Flavien Gillié', ...PD],
  ['Feketerigó (XC442745)', WC + 'Turdus_merula_-_Common_Blackbird_XC442745.mp3', 'James Ray', 'CC BY-SA 4.0', CC + 'licenses/by-sa/4.0/'], ['Széncinege (XC527981)', WC + 'Parus_major_-_Great_Tit_XC527981.mp3', 'Benoît Van Hecke', 'CC BY-SA 4.0', CC + 'licenses/by-sa/4.0/'],
  ['Szél', IA + 'aporee_46235_52528', 'Milos Vojtěchovsky', ...PD], ['Szél (2)', IA + 'aporee_14824_17288', 'Joe Stevens', ...PD],
  ["Lépések kövön", 'https://opengameart.org/content/fantozzis-footsteps-grasssand-stone', 'Fantozzi', 'CC0'], ['Lépések többféle talajon', 'https://opengameart.org/content/footsteps-on-different-surfaces', 'congusbongus, swuing és Ali_6868 felvételeiből', 'CC BY 3.0', CC + 'licenses/by/3.0/'],
]
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>
export function Credits({ onClose }: { onClose(): void }) {
  const [list, setList] = useState<Credit[]>([])
  useEffect(() => { void fetch('/data/credits.json').then((r) => r.json()).then(setList).catch(() => undefined); const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <section className="credits" role="dialog" aria-label="Források és licencek">
      <div className="panel">
        <header><h2>Források és licencek</h2><button className="text" onClick={onClose} autoFocus>Bezárás</button></header>
        <h3>Mi valós, és mi közelítés?</h3>
        <p>Az épületek alaprajza, az utcák, a sínek, a szobrok és a fasorok helye az OpenStreetMap felméréséből származik. A Nagytemplom méreteit fényképekről mértük ki. A tér körüli házakat, a Nagytemplomot és a szökőkutat Blenderben modelleztük meg, szabad licencű fényképek alapján, becsült méretekkel.</p>
        <p>A többi ház homlokzata általános, kitalált; magasságuk és tetőformájuk becslés. A szobrok és a főnix szabad mintázások, nem az eredeti művek másolatai. A villamos,  a parkok fái, az utcai lámpák egy része és a kávézóterasz berendezése szintén közelítés. A modell nem fotogrammetriai felmérés.</p>
        <h3>Térképadatok</h3>
        <p>© <A href="https://www.openstreetmap.org/copyright">OpenStreetMap közreműködők</A>, Open Database License (ODbL).</p>
        <h3>Mintául szolgáló fényképek a Wikimedia Commonsról</h3>
        <p>A házak formáját és színét ezekről olvastuk le. Maguk a képek nem szerepelnek a játékban.</p>
        <ul>{list.map((c) => <li key={c.page}><A href={c.page}>{c.title}</A>, {c.author}, <A href={c.licenseUrl}>{c.license}</A></li>)}</ul>
        <h3>Anyagok, égbolt, növények, szoftver</h3>
        <p>PBR anyagok és égbolt: <A href="https://polyhaven.com/license">Poly Haven</A>, CC0. Fák: <A href="https://github.com/dgreenheck/ez-tree">EZ-Tree</A>, MIT. Megjelenítés: three.js és N8AO. Betűtípusok: Archivo és Lilita One, <A href="/licenses/lilita-one-OFL.txt">SIL OFL</A>. Az Ő és az Ű betűt mi egészítettük ki.</p>
        <h3>A sétáló alakja</h3>
        <p><A href="https://github.com/microsoft/Microsoft-Rocketbox">Microsoft Rocketbox</A>, MIT, © 2020 Microsoft. A textúrát átszíneztük.</p>
        <h3>Hangfelvételek</h3>
        <p>Valódi felvételek, de nem Debrecenben készültek. Megvágtuk, szűrtük és hangosságban egymáshoz igazítottuk őket.</p>
        <ul>{SOUNDS.map(([what, href, author, license, url]) => <li key={href}><A href={href}>{what}</A>, {author}, {url ? <A href={url}>{license}</A> : license}</li>)}</ul>
      </div>
    </section>
  )
}
