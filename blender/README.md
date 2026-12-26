# Kossuth tér – Blender-modell

`kossuth_ter.blend` (Blender 5.3, Cycles). A fájl nincs a gitben, mert 150 MB; a `src/` szkriptjeiből kb. fél perc alatt újraépül:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/src/build.py
```

Képek egy vagy több kamerából:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b blender/kossuth_ter.blend -P blender/src/shots.py -- shots=ter,kut dir=blender/renders w=1600 h=900 spp=64
```

## A játék pályája

A VENDORDEB ebből a modellből tölti be a teret. Változtatás után három lépés frissíti a `public/data/map.vdm` fájlt (kb. négy perc; `save=0` mellett a `.blend` érintetlen marad):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/src/build.py -- save=0 web=1
```

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/src/shade.py
```

```powershell
node tools/pack_map.mjs
```

```powershell
node tools/occluders.mjs
```

Az utolsó lépés megkeresi, mely falak tömörek, és a `public/data/occluders.bin` fájlba írja őket. A játék ezek alapján hagyja ki a takarásban lévő házakat. Ha a térkép változik, ezt is újra kell futtatni.

A középső lépés (`shade.py`) előre kiszámolja a lágy árnyékot: a falakhoz sarokpontonként, a talajhoz képként (`public/textures/map/shade.png`). Ha kimarad, a falak árnyék nélkül jelennek meg.

Az export a szkriptekből épít, ezért a `.blend` fájlban kézzel végzett módosítás nem kerül át. A fák, a feltérképezett sövények és a virágágyak a játékban a saját, távolság szerint egyszerűsödő változatukkal jelennek meg; a nyírt bokrok és sövénytömbök a modellből jönnek.

Az újraépítés felülírja a `.blend` fájlt. Ha kézzel módosítod, mentsd más néven.

## Az autó

Külön szkript építi a `public/models/car.glb` fájlt; a pályától független, a többi lépés nem kell hozzá.

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/src/car.py
```

`-- save=0 shot=kep.png` után nem ment, csak képet készít. A kocsi saját tervezésű, márkajelzés nélkül. Részei: `body`, egyszerűsített távoli változata (`body_far`), `wheel` és `caliper`; a kerekeket a játék helyezi el és forgatja. A tengelyek helye és a kerék mérete a `src/sim/car.ts` elején is szerepel, ha itt változik, ott is át kell írni.

## Modulok (`src/`)

A `build.py` ebben a sorrendben futtatja az építő modulokat: `church`, `ground`, `houses`, `monuments`, `places`, `malls`, `furniture`, `tram`, `plants`.

| Fájl | Tartalom |
| --- | --- |
| `church.py` | Nagytemplom |
| `ground.py` | burkolatok, úttestek, szegélyek, süllyesztett szegélyek, sávok és nyilak felfestése, aknafedelek, víznyelők, sínek |
| `houses.py` | épületek; az Aranybika portikusza fölötti íves oromzat a bikával |
| `monuments.py` | szobrok, a főnix alakja, üvegpiramis, pavilon, terasz |
| `places.py` | egyenként újramodellezett helyszínek, lásd lent |
| `malls.py` | Fórum, Debrecen Plaza, Nagypiac, Kálvin tér, Hal köz, a központ cégtáblái |
| `furniture.py`, `tram.py`, `plants.py` | utcabútorok, villamos, növényzet |
| `lib.py`, `mats.py`, `matlib.py` | geometriai eszközök, anyagok |
| `scene.py`, `shots.py` | kamerák és fények, képek készítése |
| `shade.py` | előre számolt lágy árnyék a `web.py` kimenetéhez |
| `web.py` | export a játéknak, az anyagok játékbeli táblázatával (`SPEC`) |

### `places.py`

- Főnix-szökőkút: magasított medence, félhold alakú medence, oszlop, domborműves fal, korlát, gránit pollerek, mozaikoszlopok, vízsugarak. A madarat a `monuments.py` `phoenix` függvénye adja.
- Délkeleti medence: türkiz medence, talapzatos tál, vízsugarak.
- Nyírt bokrok a kerek ágyásban, nyírt sövénytömbök a Kossuth-szobor mögött, gránitszegély a gyepek és a virágágy körül.
- Kerti fal és íves kapu a templomnál (`wall_by_church`; a `monuments.py` hívja meg, mert az üvegpiramis helyi koordináta-rendszerében épül).
- Kerti lámpák, padok, virágládák, háromkarú lámpa, szemetesek, kávézóbútor, köztük a Csapó utcai sarok berendezése.

Új anyagok a `matlib.py`-ban, játékbeli párjuk a `web.py` `SPEC` táblázatában:

- `settF`, `settB`, `settS`: kiskockakő a Főnix-kútnál, a bokroknál és a délkeleti medencénél. A játékban a kövek körgyűrűkben futnak; a gyűrűk középpontja a paletta sorában van (`SE(x, y)`). A Blender-képeken ugyanez a felület egyenes sorú burkolat.
- `mosaicG`, `mosaicT`: zöldeskék és türkiz mozaik a meglévő kék `mosaic` mellett.
- Továbbá `granite`, `brickW`, `terraL`, `blackS`, `poolBlue`, `poolT`, `poolD`, `hedgeL`.

**Több helyen szereplő számok.** Ha a `places.py`-ban változnak, ezeket is át kell írni:

- a gyűrűk középpontja: `web.py`, `SPEC` (`settF`, `settB`, `settS`);
- a Főnix-kút középpontja, a medencék sugarai és magasságai, valamint a mozgó cseppek vízsugarai mindkét kútnál: `src/sim/world/fountain.ts`. A játék ebből számolja az ütközést is. A délkeleti medence közepét mindkét oldal az OSM-körvonalból számolja.

### `malls.py`

- Három teljes épület (`forum`, `plaza`, `nagypiac`): a `houses.py` a saját homlokzata helyett ezeket hívja.
- Homlokzatok a Kálvin térhez és a Hal közhöz (`kalvinB`, `rendezveny`, `varoshaza`, `zenblokk`, `kodaly`, `greybrick`, `halhaz`, `simonffy`, `halkoz`, `kigyo`).
- Cégtáblák: minden OpenStreetMapben szereplő bolt, kávézó és bank a legközelebbi szabad falra kerül, sima betűkkel, embléma nélkül.
- Hal köz: szökőkút, szobor, teraszok, a Simonffy utca fölötti esernyők; árnyékolók a Csapó utcán.

A visszahúzott földszintek alaprajza a `city.json` `base` mezője (`tools/export_city.py`, `BASE`); a játék ezzel számolja az ütközést.

## Mi valós, mi közelítés

| Elem | Forrás |
| --- | --- |
| Alaprajzok, utak, sínek, szobrok, kerítések, a két medence körvonala, a padok többsége | OpenStreetMap |
| Sávok száma, buszöblök | OSM, ahol ott van; a többi légifelvételen megszámolva (`data/lanes.json`), a rövid mellékutcáké becsült. A sávszélesség, a nyilak, az aknafedelek és az aszfalt kopása **becsült** |
| Nagytemplom | OSM-alaprajz, fotókról leolvasott magasságok; a díszek kézzel modellezettek |
| A tér körüli homlokzatok (Árkád Kávézó, sárga ház, szürke, barna és zöld ház, Hatvan utca 1. a toronnyal, Aranybika, Kálvin téri üzletközpont stb.) | szabad licencű fotók alapján, tengelyenként modellezve; a méretek becsültek |
| Fórum, Pláza, Nagypiac, Kálvin tér, Simonffy utcai sarokházak | OSM-alaprajz, szabad licencű fotók; a méretek és a fotón nem látható oldalak becsültek |
| Hal köz szökőkútja, szobra és két háza | OSM-helyük; formájuk **szemre készült**, szabad licencű fotó nem volt |
| Többi ház | OSM-alaprajz, **általános, kitalált homlokzat** |
| Szökőkutak | OSM-körvonal; formájuk és anyaguk szabad licencű fotók alapján, a méretek becsültek. A Főnix-kút süllyesztett közepe a talaj szintjén van, mert a játék talaja sík |
| Nyírt sövénytömbök, kerti fal és kapu, kerti lámpák, virágládák, kávézóbútor | szemre elhelyezve, becsült méretekkel |
| Szobrok, főnix, a kút domborműves fala | **szabad mintázás**, nem az eredeti alkotások másolata |
| Villamos | fotó alapján, egyszerűsített belsővel; a kocsibeosztás közelítés |
| Fák, kandeláberek | helyük OSM-ből, a toronyból készült fotóról vagy ismétlődő kiosztásból; alakjuk általános |
| Távoli talaj | csak színfolt, nincs mögötte adat |

Google Maps- vagy Street View-adat nincs benne. A felhasználótól kapott Street View-képernyőképek csak azt mutatták meg, melyik helyekről van szó; nem mértünk róluk, és textúrának sem használtuk őket. A helyszínenkénti részletezés a `docs/ASSETS.md` 8. pontjában van.

## Licencek

Térképadat: © OpenStreetMap közreműködők, ODbL. Fák: EZ-Tree, MIT. Textúrák és referenciafotók: lásd `docs/ASSETS.md`.
