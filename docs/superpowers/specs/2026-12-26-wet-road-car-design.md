# Nedves út, alacsony nap, vezethető autó

Jóváhagyva: 2026-12-26 („igen” a vezethető autóra és a 12 pontos tervre).

**Cél:** a tizenkét felsorolt képi hatás valóban működjön a városban, és legyen egy vezethető autó. A 60 kép/mp továbbra is cél, ezért minden hatás ára külön mérhető és alacsony szinten kikapcsol.

| # | Kérés | Megoldás | Hol |
|---|---|---|---|
| 1 | Zaj | Nagy lágy foltok és finom szemcse a sima színű anyagokon is, ismétlődés nélkül | `materials.ts` |
| 2 | Normál | A repedések magasságából számolt felületi dőlés, a fotózott normál térkép mellé | `materials.ts` |
| 3 | Érdesség | Maszk: száraz 0,85, nedves 0,2, tócsa 0,02 | `materials.ts` (`WET`) |
| 4 | Takarás | N8AO marad, az autó alatt külön lágy folt | `Simulator.ts`, `world/car.ts` |
| 5 | Nap | `golden` napszak: 14°, meleg; a félárnyék a takaró távolságával nő | `sky.ts`, `shadow.ts` |
| 6–7 | Autó | Saját, márka nélküli modell; külön kerekek, üveg, lámpák; lakkozott fizikai anyag | `blender/src/car.py`, `world/car.ts` |
| 8 | Tükrözés | A kamera tükörképe a talaj alól, kis felbontás, a mip-szint az érdességből | `mirror.ts` |
| 9 | Köd | Magasságfüggő köd, a nap árnyéktérképén végiglépve | `post.ts` |
| 10 | Mozgási elmosás | Sebesség pontonként; az autó dobozán belül az autó mozgása számít | `post.ts`, `temporal.ts` |
| 11 | Bloom | Csak a fehérnél jóval fényesebb pont: láng, lámpa | `post.ts` |
| 12 | ACES | Utolsó lépés, a bloom után | `temporal.ts` |

**Sorrend egy képkockában:** tükörkép → város és takarás → köd → időbeli összerakás → mozgási elmosás → bloom → élesítés, ACES.

**Autó:** E beszáll és (lassan) kiszáll, WASD vezet, Szóköz kézifék, Shift nitró lánggal, V nézet, egérrel körbenézés. Falnak, fának, lámpának nekimegy, szegélyre felhajt, lépcsőre nem. Futam alatt nem használható. Gyalogosként az autó kikerülendő akadály.

**Szintek:** magas mindent tud; közepesen kisebb tükörkép és kevesebb ködlépés; alacsonyon egyik utólagos hatás sincs, a nedves út az égboltot tükrözi.

**Nem cél:** forgalom, rongálódó autó, valódi márka, eső.

**Ellenőrzés:** `tests/car.test.ts` (gyorsulás, fékezés, fordulás, fal, szegély, lépcső, ki- és beszállás), `tests/temporal.test.ts` (ACES), képek minden napszakban és szinten, hatásonkénti GPU-idő.
