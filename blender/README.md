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

A VENDORDEB ebből a modellből tölti be a teret. Változtatás után két lépés frissíti a `public/data/map.vdm` fájlt (kb. egy perc; `save=0` mellett a `.blend` érintetlen marad):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P blender/src/build.py -- save=0 web=1
```

```powershell
node tools/pack_map.mjs
```

Az export a szkriptekből épít, ezért a `.blend` fájlban kézzel végzett módosítás nem kerül át. A fák, sövények és virágágyak a játékban a saját, távolság szerint egyszerűsödő változatukkal jelennek meg.

Az újraépítés felülírja a `.blend` fájlt. Ha kézzel módosítod, mentsd más néven.

## Mi valós, mi közelítés

| Elem | Forrás |
| --- | --- |
| Alaprajzok, utak, sínek, szobrok, padok, kerítések helye | OpenStreetMap |
| Nagytemplom | OSM-alaprajz, fotókról leolvasott magasságok; a díszek kézzel modellezettek |
| A tér körüli homlokzatok (Árkád Kávézó, sárga ház, szürke és zöld ház, Aranybika, Kálvin téri üzletközpont stb.) | szabad licencű fotók alapján, tengelyenként modellezve; a méretek becsültek |
| Többi ház | OSM-alaprajz, **általános, kitalált homlokzat** |
| Szobrok, főnix | **szabad mintázás**, nem az eredeti alkotások másolata |
| Villamos | fotó alapján, egyszerűsített belsővel; a kocsibeosztás közelítés |
| Fák, kandeláberek | helyük OSM-ből, a toronyból készült fotóról vagy ismétlődő kiosztásból; alakjuk általános |
| Távoli talaj | csak színfolt, nincs mögötte adat |

Google Maps- vagy Street View-adat nincs benne.

## Licencek

Térképadat: © OpenStreetMap közreműködők, ODbL. Fák: EZ-Tree, MIT. Textúrák és referenciafotók: lásd `docs/ASSETS.md`.
