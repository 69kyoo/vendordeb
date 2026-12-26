# Takarás, kötegelés, eső, füst, éjszaka

Jóváhagyva: 2026-12-26 ("mehet").

## Mérés a munka előtt (RTX 2060, 1600×900, magas minőség)
Képkocka: templom 13,9 · Piac É 17,0 · Piac D 16,0 · Hatvan 14,9 · Csapó 13,6 · Kossuth 14,3 ms; 800–1245 rajzolási hívás.
A látómezőbe eső 348–583 városdarabból 50–110 látszik, a többi takarásban van. Cél: a Piac utcán 12 ms alatt, az új effektekkel együtt.

## Döntések
- **Takarás:** szögtartományos horizont (`src/sim/occlusion.ts`), minden képkockában a mostani nézőpontból, ezért nincs késve felbukkanó ház. Alapja a `public/data/occluders.bin`: csak olyan falszakasz takar, amelyet a `tools/occluders.mjs` a kész pályán tömörnek talált. Elvetve: GPU-lekérdezés (egy-két kockát késik), előre számolt láthatóság (nagy fájl, repülésnél nem használható).
- **Kötegelés:** anyagonként egy `BatchedMesh`, saját láthatósági listákkal a képhez, a tükörhöz és az árnyékhoz.
- **Távoli fák:** betöltéskor nyolc irányból lefényképezett képek; árnyékot továbbra is a térhatású fa vet.
- **Letöltés:** a fagenerátor képeiből csak a használtak maradnak, külön fájlként.
- **Trim sheet:** kimarad, a falak már egy közös anyagot használnak.
- **Eső:** a trainer Világ lapján (0–100%), alapból nincs. Cseppek a kész képre, gyűrűk a talaj anyagában, fröccsenés és füst közös, állandó méretű készletből.
- **Éjszaka:** a lámpák fénye egy felülnézeti fénytérkép, nem valódi fényforrás; ablakonként eldől, világít-e.
- **Színvilág:** napszakonként árnyék- és fényszín, kontraszt, telítettség az utolsó lépésben.
- Alacsony minőségen nincs fénykúp és színvilág, a füst és az eső ritkább. A menü kék órája változatlan.

## Mérés a munka után (ugyanaz a gép, nézetek és minőség)
| Hely | Előtte | Utána | Éjjel, zuhogó esőben | Rajzolási hívás |
| --- | --- | --- | --- | --- |
| Nagytemplom | 13,9 ms | 10,0 ms | 9,6 ms | 849 → 78 |
| Piac utca, észak | 17,0 | 11,4 | 11,5 | 1206 → 89 |
| Piac utca, dél | 16,0 | 11,6 | 11,7 | 875 → 73 |
| Hatvan utca | 14,9 | 9,3 | 10,0 | 1143 → 72 |
| Csapó utca | 13,6 | 7,7 | 7,5 | 800 → 53 |
| Kossuth utca | 14,3 | 7,6 | 7,7 | 1245 → 61 |

Átlagos képkockaidő, a hívások száma tükör nélküli képkockára értendő. A tükörkép csak minden második képkockában készül el, gyors forduláskor és vezetéskor mindegyikben; ilyenkor egy kocka 1–2 ms-mal hosszabb.
Takarás ellenőrzése 240 véletlen helyen: a megjeleníthető darabok 71%-a kimarad, tévesen kb. 345 millió képpontból 227 tűnt el.

## Útközben javított korábbi hibák
- A textúraélesítés felülírta a közös anyag, az üveg és a víz saját érdességét és domborzatát, ezért a térkő és a falak mattok voltak.
- A téren a burkolat alulról eltakarta a tükörképet; a tükör vágósíkja most 3,5 cm-rel a járószint fölött van.
