# Lane-true roads, frame rate and look: implementation plan

**Goal:** the three parts of the design, in this order. **Spec:** ../specs/2026-12-25-roads-performance-look-design.md
**Stack:** Python + shapely export, Blender 5.3 scripts, three.js 0.188 (WebGL 2), vitest. Executed in one session.

## Constraints
- `city.json` and `map.vdm` are only ever produced by the scripts.
- The start, all route points and all landmarks stay reachable.
- Low quality keeps working without post-processing.

## Review focus
- Widened road swallowing trees, lamps, benches or a building: none may stand on it.
- Roads that change lane count between OSM ways: width tapers, no step.
- Resize, quality change and teleport: no smear from old frames.
- Moving body, water, leaves: no lasting trail.
- Missing lane tags: still a sensible width and an honest source.

## Tasks
1. **Lane survey** `data/lanes.json`: way id -> lanes, direction, cycle lanes, parking, source. Test: every drivable way in the play area resolves.
2. **Road model** `tools/roads.py`, used by `tools/export_city.py`: `width(e)`, tapered carriageway polygons clipped from buildings, `lanes` in `city.json` (line, kind) with arrows, stop lines, islands. Tests in `tests/roads.test.ts`: width per lane 2.75-3.75 m, Hunyadi >= 15 m, nothing standing on the road.
3. **Blender ground** `blender/src/ground.py`: markings by kind, dropped kerbs, covers, patches; asphalt shader with wheel tracks and cracks; map drawing.
4. **Temporal upscaling** `src/sim/temporal.ts`: jitter, depth reprojection, neighbourhood clamp, sharpen. Replaces MSAA + SMAA on medium and high.
5. **Trees and shadow**: cheaper distant trees; near shadow map plus a far one refreshed less often.
6. **Baked shade**: per-vertex sky visibility from Blender in the free normal byte; materials use it.
7. **Look**: tone mapping, asphalt, glass, leaves.
8. **Measure** the three views before/after, run all tests and the build, look at it in the game, update docs.
