import { useEffect, useState } from 'react'
interface Credit { file: string; title: string; page: string; author: string; license: string; licenseUrl: string }
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>
export function Credits({ onClose }: { onClose(): void }) {
  const [list, setList] = useState<Credit[]>([])
  useEffect(() => { void fetch('/data/credits.json').then((r) => r.json()).then(setList).catch(() => undefined); const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <section className="credits" role="dialog" aria-label="Források és licencek">
      <div className="panel">
        <header><h2>Források és licencek</h2><button className="text" onClick={onClose} autoFocus>Bezárás</button></header>
        <h3>Mi valós, és mi közelítés?</h3>
        <p>Az épületek alaprajza, az utcák, a sínek, a szobrok és a fasorok helye az OpenStreetMap felméréséből származik. A Nagytemplom méreteit fényképekről mértük ki. A Kossuth tér és a Piac utca {list.length || 24} homlokzatrészlete valódi, szabad licencű fénykép alapján készült.</p>
        <p>A többi ház homlokzata, magassága és tetőformája becslés. A szobrok alakjai, a parkok fái, az utcai lámpák egy része és a kávézóterasz berendezése szintén közelítés. A modell nem fotogrammetriai felmérés.</p>
        <h3>Térképadatok</h3>
        <p>© <A href="https://www.openstreetmap.org/copyright">OpenStreetMap közreműködők</A>, Open Database License (ODbL).</p>
        <h3>Homlokzatfotók a Wikimedia Commonsról</h3>
        <p>A képeket kivágtuk, a perspektívát kiegyenesítettük, a fényerőt módosítottuk. Az így kapott textúrákra az eredeti kép licence érvényes.</p>
        <ul>{list.map((c) => <li key={c.file}><A href={c.page}>{c.title}</A>, {c.author}, <A href={c.licenseUrl}>{c.license}</A></li>)}</ul>
        <h3>Anyagok, égbolt, növények, szoftver</h3>
        <p>PBR anyagok és égbolt: <A href="https://polyhaven.com/license">Poly Haven</A>, CC0. Fák: <A href="https://github.com/dgreenheck/ez-tree">EZ-Tree</A>, MIT. Megjelenítés: three.js és N8AO. Betűtípus: Archivo, SIL OFL. A hangokat a program állítja elő.</p>
      </div>
    </section>
  )
}
