# Lane-true roads, higher frame rate, more lifelike picture (approved 2026-12-25)

**Why.** Carriageway width comes from the road class, not the lane count: Hunyadi János utca (5 and 6 lanes) is drawn 7.2 m wide, Hatvan utca (4 lanes) 6 m and unmarked, one-lane Vár utca 6 m. On an RTX 2060 at 1080p, high quality, a frame takes about 36 ms in Piac utca, 27 ms on the square, 20 ms in Hunyadi utca.

**Goals**
- Every carriageway has its real number of lanes and a matching width, kept clear of buildings. Each value says whether it is `osm`, `imagery` or `estimated`.
- Lane lines, solid lines, arrows, stop lines, bus bays, cycle lanes, parking, islands, dropped kerbs; asphalt with patches, cracks, wheel tracks and covers. Trees, lamps and the map follow the new roads.
- At least 60 fps on that machine at all three places, measured before and after.
- Baked soft shade in corners, gateways and under eaves; more natural colour; better asphalt, glass and leaves.

**Not goals.** WebGPU rewrite, less detail, traffic, a larger map.

**Constraints.** OpenStreetMap is the source of geometry. Google imagery is not traced or copied. Nothing invented is passed off as surveyed (docs/ASSETS.md).

**Approaches.** Chosen: render at lower resolution and rebuild a sharp picture from previous frames, plus cheaper trees and shadows. Fallback if ghosting is disturbing: the present anti-aliasing. Rejected: WebGPU (touches almost every material), only lowering detail (worse picture).
