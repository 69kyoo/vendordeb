# Asset manifest

Everything the app ships, where it came from, its licence, and how far it can be trusted. The app shows the same credits under **Források és licencek**.

## 1. Geographic data

| Asset | Source | Licence | Attribution | Use |
| --- | --- | --- | --- | --- |
| `data/osm-extract.json` (raw), `public/data/city.json`, `public/data/roofs.bin` (derived) | [OpenStreetMap](https://www.openstreetmap.org/#map=18/47.5315/21.6245), extract dated 2026-12-24 | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | "© OpenStreetMap contributors"; the derived database stays under ODbL | Footprints, streets, rails, squares, furniture and tree positions |

Local frame: origin 47.5315° N, 21.6245° E, x east, y north, in metres.

## 2. Photographs used as textures (Wikimedia Commons)

25 textures cut from 18 photographs, assigned to buildings in `src/data-facades.ts`. Each is used only on the building or connected block that it shows. On long buildings one photographed bay repeats, also on walls that were not photographed; the old town hall's side wing and Kálvin tér 17's east front are repeated or mirrored from the photographed half. The photographs contain whatever stood in front of the houses that day: trees, lamps, shadows, a phone booth and some people. Textures derived from CC BY-SA photographs stay under the same CC BY-SA version.

| File in `public/` | Photograph | Author | Licence | Use |
| --- | --- | --- | --- | --- |
| `facades/arcade.jpg` | [Piac Straße 2, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_2,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/peach.jpg` | [Piac Straße 4, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_4,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/cream.jpg` | [Piac Straße 2, 4, 6, 8, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_2,_4,_6,_8,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/yellow.jpg` | [Piac Straße 2, 4, 6, 8, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_2,_4,_6,_8,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/grey.jpg` | [Debrecen Blick von der Großen Kirche auf den Kálvin tér 4.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_4.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/green.jpg` | [Debrecen Blick von der Großen Kirche auf den Kálvin tér 4.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_4.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/brown.jpg` | [Debrecen Blick von der Großen Kirche auf den Kálvin tér 4.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_4.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/piac18w.jpg` | [Piac Straße 18, Fassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_18,_Fassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/piac18n.jpg` | [Dósa Nádor Platz und Zamenhof Straße Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:D%C3%B3sa_N%C3%A1dor_Platz_und_Zamenhof_Stra%C3%9Fe_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/piac20c.jpg` | [Debrecen régi városháza.jpg](https://commons.wikimedia.org/wiki/File:Debrecen_r%C3%A9gi_v%C3%A1rosh%C3%A1za.jpg) | User:Mathae | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5) | Facade texture, rectified and colour-corrected |
| `facades/piac20w.jpg` | [Debrecen régi városháza 1.jpg](https://commons.wikimedia.org/wiki/File:Debrecen_r%C3%A9gi_v%C3%A1rosh%C3%A1za_1.jpg) | User:Mathae | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5) | Facade texture, rectified and colour-corrected |
| `facades/bank.jpg` | [Piac utca 22-24, Debrecen – 2017-07-22 – 4.jpg](https://commons.wikimedia.org/wiki/File:Piac_utca_22-24,_Debrecen_%E2%80%93_2017-07-22_%E2%80%93_4.jpg) | Johan Jönsson (Julle) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Facade texture, rectified and colour-corrected |
| `facades/subE.jpg` | [Piac Straße 17, NO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_17,_NO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/subN.jpg` | [Piac Straße 17, NO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_17,_NO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/pink.jpg` | [Piac Straße 19 und 17, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_19_und_17,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/s2n.jpg` | [Simonffy Straße 2, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_2,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/s1e.jpg` | [Simonffy Straße 1, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/s1c.jpg` | [Simonffy Straße 1, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/patika.jpg` | [Széchenyi Straße 1, Ostfassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Sz%C3%A9chenyi_Stra%C3%9Fe_1,_Ostfassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/hatvan.jpg` | [Hatvan Straße 1, Múzeum Straße 2, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_Stra%C3%9Fe_1,_M%C3%BAzeum_Stra%C3%9Fe_2,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/kalvin17e.jpg` | [Kálvinplatz 17, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:K%C3%A1lvinplatz_17,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/kalvin17s.jpg` | [Kálvinplatz 17, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:K%C3%A1lvinplatz_17,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/white.jpg` | [Debrecen Blick von der Großen Kirche auf den Kálvin tér 2.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_2.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/bika.jpg` | [Debrecen Blick von der Großen Kirche auf den Kálvin tér 2.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_2.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |
| `facades/kistemplom.jpg` | [Debrecen, Hungary - panoramio (6).jpg](https://commons.wikimedia.org/wiki/File:Debrecen,_Hungary_-_panoramio_(6).jpg) | Michal Gorski | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Facade texture, rectified and colour-corrected |

Further Commons photographs were used only as references for measuring and modelling. None of them is shipped.

## 3. Generic materials, sky

| Asset | Source | Licence | Attribution | Use |
| --- | --- | --- | --- | --- |
| `textures/asphalt_02_*` | [Poly Haven: asphalt_02](https://polyhaven.com/a/asphalt_02) | CC0 1.0 | none required | roads |
| `textures/clay_roof_tiles_02_*` | [Poly Haven: clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) | CC0 1.0 | none required | red roofs |
| `textures/concrete_pavement_02_*` | [Poly Haven: concrete_pavement_02](https://polyhaven.com/a/concrete_pavement_02) | CC0 1.0 | none required | square paving, pavements |
| `textures/concrete_pavers_02_*` | [Poly Haven: concrete_pavers_02](https://polyhaven.com/a/concrete_pavers_02) | CC0 1.0 | none required | tram bed, park paths |
| `textures/granite_tile_*` | [Poly Haven: granite_tile](https://polyhaven.com/a/granite_tile) | CC0 1.0 | none required | stone surfaces |
| `textures/grey_plaster_03_*` | [Poly Haven: grey_plaster_03](https://polyhaven.com/a/grey_plaster_03) | CC0 1.0 | none required | church plinth, chimneys |
| `textures/grey_roof_tiles_02_*` | [Poly Haven: grey_roof_tiles_02](https://polyhaven.com/a/grey_roof_tiles_02) | CC0 1.0 | none required | grey roofs |
| `textures/leafy_grass_*` | [Poly Haven: leafy_grass](https://polyhaven.com/a/leafy_grass) | CC0 1.0 | none required | lawns |
| `textures/painted_plaster_wall_*` | [Poly Haven: painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | CC0 1.0 | none required | plaster, church walls |
| `textures/white_plaster_02_*` | [Poly Haven: white_plaster_02](https://polyhaven.com/a/white_plaster_02) | CC0 1.0 | none required | kerbs, flat roofs |
| `textures/worn_asphalt_*` | [Poly Haven: worn_asphalt](https://polyhaven.com/a/worn_asphalt) | CC0 1.0 | none required | cycle paths |
| `env/sky.jpg`, `env/env_1k.hdr` | [Poly Haven](https://polyhaven.com/hdris) sky | CC0 1.0 | none required | Sky dome, image-based light |

These are generic surfaces. They do not depict Debrecen.

## 4. Made for this project

| Asset | Made by | Note |
| --- | --- | --- |
| Great Church model | `src/sim/world/church.ts` | Plan from OSM, elevations measured from photographs |
| `facades/classic, gArch, gShop, block, house, plain` | `tools/make_tiles.py` | Procedural, **not** real facades |
| `models/*.bin` | `tools/make_statues.py` | Original sculpts, approximate figures |
| `preview/landing.jpg` | Rendered by the simulator itself (`src/dev.ts`) | Contains the CC BY-SA textures above |
| All sound | `src/sim/audio.ts` | Synthesised at run time, no recordings |

## 5. Software

three.js (MIT), React (MIT), EZ-Tree (MIT; its bundled bark and leaf textures are used for the trees), N8AO (CC0-1.0 per its package), postprocessing (Zlib), 3d-tiles-renderer (Apache-2.0), Archivo typeface (SIL OFL 1.1).

## 6. What is verified and what is approximated

| Element | Status |
| --- | --- |
| Building footprints, streets, rails, squares, fountain outline, monuments' positions | Real, from OSM |
| Great Church | Custom model. Plan real; heights and details measured from photographs, a few decimetres of error is likely. Clock dials are fixed at 14:50 |
| Building heights | 23 measured from photographs, 24 from OSM storey counts, **431 estimated** |
| Facades | Photographs on the main frontages listed above. All other facades are procedural stand-ins |
| Roof shapes | Estimated, except where photographs show them |
| Kistemplom | Tower photo-textured and measured; the nave's side windows are assumed |
| Phoenix fountain | Outline real, heights and levels read from photographs, simplified |
| Statues | Position and overall pose real, figures approximate |
| Trees | 16 individually mapped, 19 placed from a photograph, 279 spaced along mapped rows, 90 scattered in mapped green areas. Species are generic |
| Lamp posts | 8 historic posts placed from a photograph, 16 continue their rhythm, 150 street lamps spaced along streets |
| Street furniture | Partly mapped in OSM, partly placed by rule |

## 7. Sources that were checked and rejected

| Source | Reason |
| --- | --- |
| Google Photorealistic 3D Tiles | Needs a key and has [separate terms for the EEA](https://developers.google.com/maps/comms/eea/map-tiles); available only as an optional, untested streaming layer. Nothing is extracted from it |
| Google Maps / Street View | Extraction is not allowed by the terms |
| GlobalBuildingAtlas | Non-commercial licence |
| Lechner Knowledge Centre orthophoto 2023 | The free version is too coarse (12.5 m per pixel) |
| Overture Maps | No building heights for this area |
