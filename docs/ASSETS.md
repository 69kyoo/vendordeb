# Asset manifest

Everything the app ships, where it came from, its licence, and how far it can be trusted. The app shows the credits under **Források és licencek**; its list of photographs is read from `public/data/credits.json`, which holds both tables of section 2.

## 1. Geographic data

| Asset | Source | Licence | Attribution | Use |
| --- | --- | --- | --- | --- |
| `data/osm-extract.json` (raw), `public/data/city.json`, `blender/assets/roofs.bin`, `public/data/map.vdm` (derived) | [OpenStreetMap](https://www.openstreetmap.org/#map=18/47.5315/21.6245), extract dated 2026-12-24 | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | "© OpenStreetMap contributors"; the derived database stays under ODbL | Footprints, streets, rails, squares, furniture and tree positions |

Local frame: origin 47.5315° N, 21.6245° E, x east, y north, in metres.

Lane counts: `data/lanes.json` was made for this project by counting lanes by eye on [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9), viewed live. No imagery is stored or shipped and nothing was traced from it: the street lines are OpenStreetMap's. Google imagery was used neither for counting nor for tracing. Where a street is marked `estimated` in `city.json`, its lanes are a guess from the class of the road. `shade.png` is computed by `blender/src/shade.py` from the project's own model.

## 2. Photographs used as references (Wikimedia Commons)

The houses round the square were modelled by eye from these photographs: number of bays, window shapes, mouldings, colours. The photographs themselves are **not shipped**; earlier versions used them as textures.

| Photograph | Author | Licence |
| --- | --- | --- |
| [Piac Straße 2, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_2,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Piac Straße 4, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_4,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Piac Straße 2, 4, 6, 8, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_2,_4,_6,_8,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Debrecen Blick von der Großen Kirche auf den Kálvin tér 4.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_4.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Piac Straße 18, Fassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_18,_Fassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Dósa Nádor Platz und Zamenhof Straße Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:D%C3%B3sa_N%C3%A1dor_Platz_und_Zamenhof_Stra%C3%9Fe_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Debrecen régi városháza.jpg](https://commons.wikimedia.org/wiki/File:Debrecen_r%C3%A9gi_v%C3%A1rosh%C3%A1za.jpg) | User:Mathae | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5) |
| [Debrecen régi városháza 1.jpg](https://commons.wikimedia.org/wiki/File:Debrecen_r%C3%A9gi_v%C3%A1rosh%C3%A1za_1.jpg) | User:Mathae | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5) |
| [Piac utca 22-24, Debrecen – 2017-07-22 – 4.jpg](https://commons.wikimedia.org/wiki/File:Piac_utca_22-24,_Debrecen_%E2%80%93_2017-07-22_%E2%80%93_4.jpg) | Johan Jönsson (Julle) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| [Piac Straße 17, NO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_17,_NO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Piac Straße 19 und 17, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_19_und_17,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Simonffy Straße 2, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_2,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Simonffy Straße 1, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Széchenyi Straße 1, Ostfassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Sz%C3%A9chenyi_Stra%C3%9Fe_1,_Ostfassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Hatvan Straße 1, Múzeum Straße 2, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_Stra%C3%9Fe_1,_M%C3%BAzeum_Stra%C3%9Fe_2,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Kálvinplatz 17, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:K%C3%A1lvinplatz_17,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Debrecen Blick von der Großen Kirche auf den Kálvin tér 2.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_Blick_von_der_Gro%C3%9Fen_Kirche_auf_den_K%C3%A1lvin_t%C3%A9r_2.JPG) | Zairon | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| [Debrecen, Hungary - panoramio (6).jpg](https://commons.wikimedia.org/wiki/File:Debrecen,_Hungary_-_panoramio_(6).jpg) | Michal Gorski | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |

These were used for remodelling the two fountains and their surroundings (`blender/src/places.py`) and three facades (`blender/src/houses.py`), together with *Hatvan Straße 1, Múzeum Straße 2* from the table above. They are visual references only and are **not shipped**. Authors and licences are as Commons gave them when the pictures were looked up.

| Photograph | Author | Licence | Shows |
| --- | --- | --- | --- |
| [Kossuthplatz, Piac Straße, SO Brunnen, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Kossuthplatz,_Piac_Stra%C3%9Fe,_SO_Brunnen,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | south-east pool |
| [Kossuthplatz, Piac Straße, SO Brunnen, W, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Kossuthplatz,_Piac_Stra%C3%9Fe,_SO_Brunnen,_W,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | south-east pool, bowl |
| [Fountain. - Kossuth Square, DebrecenDSCN0202.jpg](https://commons.wikimedia.org/wiki/File:Fountain._-_Kossuth_Square,_DebrecenDSCN0202.jpg) | Yoav Dothan | GPL (as given on Commons) | Phoenix fountain, whole |
| [Phoenix fountain, detail, DebrecenDSCN0203.jpg](https://commons.wikimedia.org/wiki/File:Phoenix_fountain,_detail,_DebrecenDSCN0203.jpg) | Yoav Dothan | GPL (as given on Commons) | Phoenix fountain, column, railing and falling water |
| [Phoenix fountain, detail, DebrecenDSCN0204.jpg](https://commons.wikimedia.org/wiki/File:Phoenix_fountain,_detail,_DebrecenDSCN0204.jpg) | Yoav Dothan | GPL (as given on Commons) | Phoenix fountain, relief wall |
| [Phoenix fountain, statue, P190713b Debreczyn IMGP201721.jpg](https://commons.wikimedia.org/wiki/File:Phoenix_fountain,_statue,_P190713b_Debreczyn_IMGP201721.jpg) | user:Pibwl | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | the phoenix |
| [Debrecen Főtér.jpg](https://commons.wikimedia.org/wiki/File:Debrecen_F%C5%91t%C3%A9r.jpg) | PePM at Hungarian Wikipedia | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | south-east pool, planter and flower bed |
| [Debrecen Főtér1.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_F%C5%91t%C3%A9r1.JPG) | Darinko | Public domain | Phoenix fountain, column and raised basin |
| [Debrecen főtér.JPG](https://commons.wikimedia.org/wiki/File:Debrecen_f%C5%91t%C3%A9r.JPG) | Darinko | Public domain | Phoenix fountain, bollards, mosaic posts, hotel front |
| [Debrecen - panoramio (5).jpg](https://commons.wikimedia.org/wiki/File:Debrecen_-_panoramio_(5).jpg) | Andrei Dan Suciu | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Phoenix fountain, raised basin, setts, hotel portico |
| [Debrecen - panoramio (7).jpg](https://commons.wikimedia.org/wiki/File:Debrecen_-_panoramio_(7).jpg) | Andrei Dan Suciu | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | a different fountain, not one of the two modelled |
| [Great Protestant Church, Kossuth square 2015-08-16, Debrecen - panoramio (9).jpg](https://commons.wikimedia.org/wiki/File:Great_Protestant_Church,_Kossuth_square_2015-08-16,_Debrecen_-_panoramio_(9).jpg) | cisko66 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Phoenix fountain and the paving of the square |
| [Buchhandlung und Café, Kálvinplatz, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Buchhandlung_und_Caf%C3%A9,_K%C3%A1lvinplatz,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | glass-fronted bookshop and café by the church |
| [Denkmäler, Kálvinplatz, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Denkm%C3%A4ler,_K%C3%A1lvinplatz,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | statues and lawn |
| [Fahnenmast Nationaler Gedenkplatz, Kálvinplatz, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Fahnenmast_Nationaler_Gedenkplatz,_K%C3%A1lvinplatz,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | flagpole |
| [Gedenkgarten Kálvinplatz, O Tor, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Gedenkgarten_K%C3%A1lvinplatz,_O_Tor,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | green iron gate of the memorial garden, not the arched gate |
| [Hatvan Straße 1, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_Stra%C3%9Fe_1,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Hatvan utca 1, wide curved corner towards the square |
| [Hatvan Straße 1, Múzeum Straße 2, O Eingang, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_Stra%C3%9Fe_1,_M%C3%BAzeum_Stra%C3%9Fe_2,_O_Eingang,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Hatvan utca 1, entrance court |
| [Hatvan Straße 1, Turm, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_Stra%C3%9Fe_1,_Turm,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Hatvan utca 1, tower |
| [Hatvan utca 1, Debrecen 0315 (27964353851).jpg](https://commons.wikimedia.org/wiki/File:Hatvan_utca_1,_Debrecen_0315_(27964353851).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Hatvan utca 1, tower |
| [Hatvan utca 1, Múzeum utca 2, Debrecen 0263 (27940899231).jpg](https://commons.wikimedia.org/wiki/File:Hatvan_utca_1,_M%C3%BAzeum_utca_2,_Debrecen_0263_(27940899231).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Hatvan utca 1, tower and corner |
| [Hatvan utca 1, Múzeum utca 2, Debrecen - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Hatvan_utca_1,_M%C3%BAzeum_utca_2,_Debrecen_-_panoramio.jpg) | Gyula Péter | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Hatvan utca 1, tower and corner |

### Shopping centres, Kálvin tér, Hal köz and the shops

Looked at for shapes, colours and window rhythm of the places in section 8. None is shipped or used as a texture.

| Photograph | Author | Licence | Shows |
| --- | --- | --- | --- |
| [Debrecen, Fórum bevásárló központ - panoramio.jpg](https://commons.wikimedia.org/wiki/File:Debrecen,_F%C3%B3rum_bev%C3%A1s%C3%A1rl%C3%B3_k%C3%B6zpont_-_panoramio.jpg) | Takács Tibor | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Fórum: walls, towers, portals, parking decks |
| [Forum Bevásárlóközpont, 2010-09-04 Debrecen - panoramio (8).jpg](https://commons.wikimedia.org/wiki/File:Forum_Bev%C3%A1s%C3%A1rl%C3%B3k%C3%B6zpont,_2010-09-04_Debrecen_-_panoramio_(8).jpg) | Mister No | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Fórum: walls, towers, portals, parking decks |
| [Forum Debrecen.JPG](https://commons.wikimedia.org/wiki/File:Forum_Debrecen.JPG) | PePM at Hungarian Wikipedia | Public domain | Fórum: walls, towers, portals, parking decks |
| [Forum shopping center, interior, Debrecen 0339 (27428210804).jpg](https://commons.wikimedia.org/wiki/File:Forum_shopping_center,_interior,_Debrecen_0339_(27428210804).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Fórum, interior; looked at only |
| [Forum shopping center, interior, escalator, Debrecen 0338 (27939689892).jpg](https://commons.wikimedia.org/wiki/File:Forum_shopping_center,_interior,_escalator,_Debrecen_0338_(27939689892).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Fórum, interior; looked at only |
| [Fórum bevásárlóközpont, Debrecen 0332 (27428203944).jpg](https://commons.wikimedia.org/wiki/File:F%C3%B3rum_bev%C3%A1s%C3%A1rl%C3%B3k%C3%B6zpont,_Debrecen_0332_(27428203944).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Fórum: walls, towers, portals, parking decks |
| [Csapó Straße 30, Blumenbeet, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Csap%C3%B3_Stra%C3%9Fe_30,_Blumenbeet,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Fórum: walls, towers, portals, parking decks |
| [Burgundia Straße 1, 3 und 5, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Burgundia_Stra%C3%9Fe_1,_3_und_5,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Fórum: walls, towers, portals, parking decks |
| [Vár Straße 3, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:V%C3%A1r_Stra%C3%9Fe_3,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Nagypiac market hall |
| [Vár Straße 3, NW, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:V%C3%A1r_Stra%C3%9Fe_3,_NW,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Nagypiac market hall |
| [Péterfia Straße 18, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:P%C3%A9terfia_Stra%C3%9Fe_18,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Debrecen Plaza, street front |
| [Tram in Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Tram_in_Debrecen.jpg) | Pudelek (Marcin Szala) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Debrecen Plaza, street front |
| [Hotel Centrum, 2014 Debrecen - panoramio (6).jpg](https://commons.wikimedia.org/wiki/File:Hotel_Centrum,_2014_Debrecen_-_panoramio_(6).jpg) | Andrei Dan Suciu | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Kálvin tér courtyard |
| [Blumenbeet, Kálvinplatz, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Blumenbeet,_K%C3%A1lvinplatz,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (143457104362881, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M17S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(143457104362881,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M17S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (4022771701095027, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M20S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(4022771701095027,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M20S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (368625191236626, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M23S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(368625191236626,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M23S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (474731223810868, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M22S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(474731223810868,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M22S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (385305589311539, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M24S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(385305589311539,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M24S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (837973783786188, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M28S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(837973783786188,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M28S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (332493044874374, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M32S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(332493044874374,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M32S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (141298001254508, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M33S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(141298001254508,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M33S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (811208126200974, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M26S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(811208126200974,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M26S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (514517849677190, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M34S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(514517849677190,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M34S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (565315491125297, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M36S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(565315491125297,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M36S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (1143123909490138, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M38S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(1143123909490138,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M38S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Mapillary (147653167373050, 6zpr8o7931caqflwdwvqyh) (zsolt) 2017-12-02 12H20M40S000.jpg](https://commons.wikimedia.org/wiki/File:Mapillary_(147653167373050,_6zpr8o7931caqflwdwvqyh)_(zsolt)_2017-12-02_12H20M40S000.jpg) | zsolt | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Kálvin tér and its courtyard, new town hall, music school |
| [Simonffy Straße 1, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Simonffy utca corner houses |
| [Simonffy Straße 1, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Simonffy utca corner houses |
| [Simonffy Straße 2, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_2,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Simonffy utca corner houses |
| [Simonffy Straße 2, NO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_2,_NO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Simonffy utca corner houses |
| [Villamosmegálló, Simonffy utca 1 és 2, Debrecen 0458 (28246636201).jpg](https://commons.wikimedia.org/wiki/File:Villamosmeg%C3%A1ll%C3%B3,_Simonffy_utca_1_%C3%A9s_2,_Debrecen_0458_(28246636201).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Simonffy utca corner houses |
| [Simonffy Street and Piac Street corner, Debrecen, Hungary - panoramio - Gyula Péter.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Street_and_Piac_Street_corner,_Debrecen,_Hungary_-_panoramio_-_Gyula_P%C3%A9ter.jpg) | Gyula Péter | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Simonffy utca corner houses |
| [Simonffy Straße 1, Balkone, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Simonffy_Stra%C3%9Fe_1,_Balkone,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Simonffy utca corner houses |
| [Csapó Straße, Fußgängerzone, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Csap%C3%B3_Stra%C3%9Fe,_Fu%C3%9Fg%C3%A4ngerzone,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Csapó utca, shelters and shop fronts |
| [Csapó Straße 29-35, Ecke, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Csap%C3%B3_Stra%C3%9Fe_29-35,_Ecke,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Csapó utca, shelters and shop fronts |
| [Csapó utca 29-35, Debrecen 0334 (27761573930).jpg](https://commons.wikimedia.org/wiki/File:Csap%C3%B3_utca_29-35,_Debrecen_0334_(27761573930).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Csapó utca, shelters and shop fronts |
| [Dósa Nádor Platz von Csapó Straße, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:D%C3%B3sa_N%C3%A1dor_Platz_von_Csap%C3%B3_Stra%C3%9Fe,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Csapó utca, shelters and shop fronts |
| [Dósa Nádor tér, Csapó utca felől, Debrecen 0327 (27428196614).jpg](https://commons.wikimedia.org/wiki/File:D%C3%B3sa_N%C3%A1dor_t%C3%A9r,_Csap%C3%B3_utca_fel%C5%91l,_Debrecen_0327_(27428196614).jpg) | János Korom Dr. | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Csapó utca, shelters and shop fronts |
| [Dósa Nádor Platz 10, Fassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:D%C3%B3sa_N%C3%A1dor_Platz_10,_Fassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | looked at only, the house is not remodelled |
| [Piac Straße 23, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_23,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | shop fronts in Piac utca and Széchenyi utca |
| [Piac Straße 29, SO, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Piac_Stra%C3%9Fe_29,_SO,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | shop fronts in Piac utca and Széchenyi utca |
| [Széchenyi Straße 1, N, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Sz%C3%A9chenyi_Stra%C3%9Fe_1,_N,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | shop fronts in Piac utca and Széchenyi utca |
| [Széchenyi Straße 1, Ostfassade, 2022 Debrecen.jpg](https://commons.wikimedia.org/wiki/File:Sz%C3%A9chenyi_Stra%C3%9Fe_1,_Ostfassade,_2022_Debrecen.jpg) | Globetrotter19 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | shop fronts in Piac utca and Széchenyi utca |

Further Commons photographs were used for measuring the church and the tram. None of them is shipped.

## 3. Generic materials, sky

| Asset | Source | Licence | Attribution | Use |
| --- | --- | --- | --- | --- |
| `textures/asphalt_02_*` | [Poly Haven: asphalt_02](https://polyhaven.com/a/asphalt_02) | CC0 1.0 | none required | roads |
| `textures/brown_mud_leaves_01_*` | [Poly Haven: brown_mud_leaves_01](https://polyhaven.com/a/brown_mud_leaves_01) | CC0 1.0 | none required | soil in the beds |
| `textures/clay_roof_tiles_02_*` | [Poly Haven: clay_roof_tiles_02](https://polyhaven.com/a/clay_roof_tiles_02) | CC0 1.0 | none required | red roofs |
| `textures/concrete_pavement_02_*` | [Poly Haven: concrete_pavement_02](https://polyhaven.com/a/concrete_pavement_02) | CC0 1.0 | none required | square paving, pavements |
| `textures/concrete_pavers_02_*` | [Poly Haven: concrete_pavers_02](https://polyhaven.com/a/concrete_pavers_02) | CC0 1.0 | none required | tram bed, park paths |
| `blender/assets/textures/granite_tile_*` (not shipped) | [Poly Haven: granite_tile](https://polyhaven.com/a/granite_tile) | CC0 1.0 | none required | source of `textures/grain.jpg` |
| `blender/assets/textures/grey_plaster_03_*` (Blender only) | [Poly Haven: grey_plaster_03](https://polyhaven.com/a/grey_plaster_03) | CC0 1.0 | none required | church plinth, chimneys, granite; source of `textures/grain.jpg` |
| `textures/grain.jpg` | Made from the diffuse maps of granite_tile and grey_plaster_03 above | CC0 1.0 sources | none required | fine grain on paving, setts, masonry and plaster in the game |
| `textures/grey_roof_tiles_02_*` | [Poly Haven: grey_roof_tiles_02](https://polyhaven.com/a/grey_roof_tiles_02) | CC0 1.0 | none required | grey roofs |
| `textures/leafy_grass_*` | [Poly Haven: leafy_grass](https://polyhaven.com/a/leafy_grass) | CC0 1.0 | none required | lawns |
| `textures/painted_plaster_wall_*` | [Poly Haven: painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | CC0 1.0 | none required | plaster, church walls |
| `blender/assets/textures/white_plaster_02_*` (Blender only) | [Poly Haven: white_plaster_02](https://polyhaven.com/a/white_plaster_02) | CC0 1.0 | none required | kerbs, flat roofs |
| `textures/worn_asphalt_*` | [Poly Haven: worn_asphalt](https://polyhaven.com/a/worn_asphalt) | CC0 1.0 | none required | cycle paths |
| `env/sky.jpg`, `env/env_1k.hdr` | [Poly Haven](https://polyhaven.com/hdris) sky | CC0 1.0 | none required | Sky dome, image-based light |

`grain.jpg` (512 × 512) is the two diffuse maps after high-pass filtering, which keeps the fine grain and removes colour and large stains: granite_tile in the red channel, grey_plaster_03 in the green one, their mean in the blue one. It holds brightness variation only; the colours come from the material table. There is no script for it in `tools/`.

These are generic surfaces. They do not depict Debrecen.

## 4. Sound recordings

All 18 files in `public/audio/` are real recordings, cut, filtered, levelled and re-encoded by `tools/make_audio.py`. **None was recorded in Debrecen**; they stand in for the kind of place. Where the player hears them is worked out from the mapped roads, tracks, trees and fountains.

| File in `public/audio/` | Recording | Author | Licence | Use |
| --- | --- | --- | --- | --- |
| `birds1, birds2` | [Field recording, Keszthely](https://archive.org/details/aporee_70916_82687) | Piotrek Zyla | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | park bed |
| `water` | [Fountain, Palatinus, Budapest](https://archive.org/details/aporee_47789_54307) | Santiago Cáceres | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | fountains |
| `city1, city2, city3, road1` | [City square, Chelyabinsk](https://archive.org/details/aporee_47679_54189) | kaiowass | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | city bed, near road |
| `road2` | [Károly körút, Budapest](https://archive.org/details/aporee_6208_7735) | Frank Schulte | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | near road; this file stays CC BY-SA 3.0 |
| `trams` | [Tram, Tours](https://archive.org/details/aporee_37651_43106) | Vincent Duseigne | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | passing trams |
| `cars` | [Avenue Wielemans Ceuppens, Brussels](https://archive.org/details/aporee_72940_85161) | Flavien Gillié | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | passing cars |
| `sparrow` | [Field recording, Brussels](https://archive.org/details/aporee_71526_83445) | Flavien Gillié | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | sparrows |
| `blackbird` | [Field recording](https://archive.org/details/aporee_21611_84862); [XC442745](https://commons.wikimedia.org/wiki/File:Turdus_merula_-_Common_Blackbird_XC442745.mp3) | Flavien Gillié; James Ray | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/); [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | blackbirds; this file is CC BY-SA 4.0 |
| `tit` | [XC527981](https://commons.wikimedia.org/wiki/File:Parus_major_-_Great_Tit_XC527981.mp3) | Benoît Van Hecke | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | great tits; this file stays CC BY-SA 4.0 |
| `wind1` | [Field recording](https://archive.org/details/aporee_46235_52528) | Milos Vojtěchovsky | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | wind |
| `wind2` | [Field recording](https://archive.org/details/aporee_14824_17288) | Joe Stevens | [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/) | wind |
| `stone` | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone); [Footsteps on different surfaces](https://opengameart.org/content/footsteps-on-different-surfaces) | Fantozzi; congusbongus, from recordings by swuing | CC0 1.0; [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | steps on paving |
| `grass, gravel` | [Footsteps on different surfaces](https://opengameart.org/content/footsteps-on-different-surfaces) | congusbongus, from recordings by swuing and Ali_6868 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | steps on grass and gravel |

## 5. The walker's body

| Asset | Source | Licence | Use |
| --- | --- | --- | --- |
| `models/body.glb`, `body_diff.jpg`, `body_nor.jpg`, `head_diff.jpg`, `head_nor.jpg`, `hair.webp` | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), Male_Adult_07 and its walk, run and idle animations | MIT, © 2020 Microsoft | The visible body and its shadow. Clothes recoloured. The head is drawn only when the camera is outside; its textures are the originals, scaled down. Jumping, crouching, sitting and flying are computed in `src/sim/body.ts`, not motion captured |

## 6. Made for this project

| Asset | Made by | Note |
| --- | --- | --- |
| `data/map.vdm`: church, houses, ground, statues, fountains, clipped shrubs, tram, street furniture | `blender/src/*.py`, packed by `tools/pack_map.mjs` | Built in Blender from the OSM plan. Contains OSM-derived shapes (ODbL) |
| `textures/map/*.png` (clock dials, paving medallion) | `blender/src` | Drawn for this project, approximate |
| `blender/assets/models/*.bin` | `tools/make_statues.py` | Original sculpts, approximate figures |
| `preview/landing.jpg` | Rendered by the simulator itself (`src/dev.ts`) | The game's own map, with a brighter sun than in play |
| `src/ui/logo-paths.ts` | `tools/make_logo.mjs` | Letter outlines from Lilita One, crown and strokes drawn for this project |
| `src/ui/vendordeb-hu.otf` | `tools/make_font.mjs` | Ő ő Ű ű, which Lilita One lacks, built from its own letters. Under the same licence, SIL OFL 1.1 |
| `public/models/car.glb` | Red coupé modelled for this project by `blender/src/car.py`; own design, no make, badge or downloaded part | Its dimensions are typical values, not those of a real car |

## 7. Software

three.js (MIT), React (MIT), EZ-Tree (MIT; its bundled bark and leaf textures are used for the trees), N8AO (CC0-1.0 per its package), postprocessing (Zlib), 3d-tiles-renderer (Apache-2.0), Archivo typeface (SIL OFL 1.1), Lilita One typeface (SIL OFL 1.1, through `@fontsource/lilita-one`).

## 8. What is verified and what is approximated

| Element | Status |
| --- | --- |
| Building footprints, streets, rails, squares, fountain outlines, monuments' positions | Real, from OSM |
| Great Church | Custom model. Plan real; heights and details measured from photographs, a few decimetres of error is likely. Clock dials are fixed at 14:50. The sides, transepts and roof follow a photograph of the west side; the east side mirrors it. Floodlighting is a calculated approximation |
| Glass pyramid, flagpole | Positions from OSM. Size, brick base, rods, colours and the height of the pole estimated from one photograph; the faces are glossy panels, not see-through |
| Hotel wings, paving colours | Shapes, window rhythm and colours estimated from photographs; shop bands carry no names |
| Building heights | 32 set by hand from photographs or by eye, 24 from OSM storey counts, **422 estimated** |
| Facades | Main frontages modelled from the photographs above, dimensions estimated. **All other facades are generic and invented** |
| Roof shapes | Estimated, except where photographs show them |
| Kistemplom | Tower measured from photographs; the nave's side windows are assumed |
| Fountains, clipped shrubs, statue garden, garden wall and gate, Csapó corner, hotel portico | See the table below |
| Terrain | Flat. Only kerbs and the church steps change height |
| Place names, information cards | Real, from OSM; monuments that are not modelled get no card |
| Trams | One standing tram, modelled from photographs with a simplified interior. Moving trams and cars are heard, not seen |
| Statues | Position and overall pose real, figures approximate |
| Trees | 16 individually mapped, 19 placed from a photograph, 279 spaced along mapped rows, 90 scattered in mapped green areas. Species are generic |
| Lamp posts along streets and on the square | 8 historic posts placed from a photograph, 16 continue their rhythm, 150 street lamps spaced along streets |
| Street furniture | Partly mapped in OSM, partly placed by rule, partly placed by eye at the places below |

### The seven remodelled places

| Place | Verified from OpenStreetMap | After licensed photographs | Approximated |
| --- | --- | --- | --- |
| Phoenix fountain | Outline of the pool, drawn as arcs fitted to it within a few decimetres; position of the column with the bird | Shape, materials and arrangement: raised basin, crescent pool, column, relief wall, railing, granite bollards, mosaic posts | All heights and widths. The sunken middle and the steps down to it are modelled at ground level, because the game's ground is flat. The painted figures on the inner wall are only hinted at with coloured tiles. The motifs of the relief wall are the project's own. Number and exact places of bollards, posts and jets |
| South-east pool | Outline, smoothed between its 12 mapped points | Shape and materials: turquoise pool, stone rim, pedestal, bowl, jets | All heights and widths, the bowl's size, number and places of the jets, the flower bed beside it |
| Clipped shrubs in the round planter | None | Place and general form, from the pictures taken from the church tower | Sizes, number of shrubs, planter, ring of setts |
| Garden by the Kossuth statue | Position of the statue, outlines of the lawns and of the flower bed, the rows the trees stand in | General look only | Clipped hedge blocks, garden lamps and benches placed by eye; kerbs; the planting of the bed; the spacing of the trees along their rows |
| Garden wall and arched gate by the church | Position of the glass pyramid; footprint of the church | None: no photograph listed here shows the arched gate | Course, height and materials of the wall, the whole gate, garden lamps, litter bins, café furniture and parasols, all placed by eye |
| Csapó corner | Building footprints | Planter boxes | Planters, three-armed lamp and litter bins placed by eye |
| Portico of Hotel Aranybika | Building footprint | Curved gable with the bull, lettering, awnings | All sizes; the bull is a simplified figure |
| Hatvan utca 1 (three OSM footprints: 487010953, 312561591, 312561589) | Building footprints, address | Rounded corners, window rhythm, shutters, mansard, shopfronts, entrance court and domed tower | Tower height (about 38 m), all other sizes, the reliefs; the coat of arms is a plain panel; yard walls are plain. 312561589 is drawn 20 m high because photographs show level eaves; `city.json` still has its 15.5 m estimate |
| Post-war block by the south-east pool (244469677) | Building footprint | Stone facing, balconies, shutters, awnings, dark shopfronts | Number and spacing of the balcony stacks, which shutters are down; the two fronts without a photograph are assumed plain |
| Green corner house, Csapó utca (4191898) | Building footprint | Square front, ochre trim, oriel on the splayed corner | Sizes; the number of bays on the Csapó side is assumed |

The Google Street View screenshots supplied by the user served only to say which places were meant. Nothing was measured from them and none was used as a texture.

### Shopping centres, Kálvin tér, Hal köz and the shops

| Place | Verified from OpenStreetMap | After licensed photographs | Approximated |
| --- | --- | --- | --- |
| Fórum (135802973) | Footprint, shop names | South, east and north fronts: sign tower, round finned tower, stone wedge, glass corner, portals, parking decks | All heights and widths. No free picture shows the west side, which is plain stone with shop windows. Which shop hangs on which board is not verified |
| Debrecen Plaza (121177949) | Footprint, shop names | Front on Péterfia utca: recessed ground floor, red columns, grey clinker with slots, stepped white blocks | Sizes; the south, west and north fronts repeat the photographed one; places of the boards |
| Nagypiac (445512691) | Footprint | North-west front, west side with stairs | Sizes, the south-east fronts, entrance |
| Kálvin tér: courtyard (304275917), new town hall (186465879), music school (458592664, 486975920), clinker block (486980111) | Footprints | Materials, bays and colours | Heights and widths; the north wing and the town hall entrance are placed by eye |
| Hal köz: fountain and sculpture | Their positions | **None: no freely licensed picture was found** | The whole shape, modelled by eye; café tables, parasols and the umbrellas over Simonffy utca |
| Houses by Hal köz (486144742, 486171960) | Footprints | None | Fronts modelled by eye |
| Simonffy utca corner houses (312722615, 312722626) | Footprints | Ground floor, clinker, dressings, corner domes | Sizes, number of bays |
| House with the pharmacy (312176642) | Footprint | Front | Sizes; that this footprint is the photographed house is likely, not confirmed |
| Shop signs in the centre | Name and approximate place of every shop, café and bank mapped in OpenStreetMap | None | Sign shape, colour and lettering are our own; the wall is the nearest one facing open ground. Shops may have changed since they were mapped |

The ground floors along the pedestrian part of Csapó utca are drawn as rows of shop windows, as the photographs show, but the windows themselves are generic; only shops mapped in OpenStreetMap have a name.

Company names are written in plain type; no logo is copied.

Google Maps and Apple Maps were opened only to see what stands where and which shops exist today. Nothing was measured, traced, downloaded or extracted from them, and none of their pictures is a texture.

## 9. Sources that were checked and rejected

| Source | Reason |
| --- | --- |
| Google Photorealistic 3D Tiles | Needs a key and has [separate terms for the EEA](https://developers.google.com/maps/comms/eea/map-tiles); available only as an optional, untested streaming layer. Nothing is extracted from it |
| Google Maps / Street View, Apple Maps | Extraction is not allowed by the terms. Looked at only to identify places, see section 8 |
| GlobalBuildingAtlas | Non-commercial licence |
| Lechner Knowledge Centre orthophoto 2023 | The free version is too coarse (12.5 m per pixel) |
| Overture Maps | No building heights for this area |
