# VENDORDEB

A first-person free-running game around Kossuth tér, the Reformed Great Church and Piac utca in Debrecen, in the browser. Explore freely and discover twelve real landmarks, or race against your own best time on four routes. The interface is Hungarian.

The map is modelled in Blender from OpenStreetMap data, with freely licensed photographs as references. It is not photogrammetry. [docs/ASSETS.md](docs/ASSETS.md) lists every asset, its licence, and which parts are real and which are estimated.

## Run

Needs Node.js 20.19+ or 22.12+ (developed on 24) and a desktop browser with WebGL 2.

```
npm install
npm run dev        # http://localhost:5173
npm run build      # type check + production build into dist/
npm run preview    # serve dist/
npm test
```

## Controls

| Key | Action |
| --- | --- |
| W A S D | move |
| Mouse | look (drag with the button held if the browser refuses to capture the mouse) |
| Left Shift | sprint while held |
| R | switch between walking and running |
| Space | jump, or vault a hedge, flower bed or fence in front of you |
| Left Ctrl or C | crouch, or slide when sprinting |
| E | get into the car, sit down, read about a monument |
| M | map (pauses the game) |
| T | restart the timed run |
| Esc | pause menu |
| H | show or hide the controls |
| F2 | frame rate |
| G | fall down limp; hold it to stay down |
| V | switch between the inside, outside and distant outside view |
| F4 | trainer |

The whole city loads before the main menu appears, so starting is immediate and returning to the menu keeps it loaded. Touch-only devices load it when Play is pressed and see a still picture until then.

### Car

A red coupé waits near the start line, off the tram tracks. Walk up to it and press E. W accelerates, S brakes and reverses, A and D steer, Space is the handbrake, Left Shift burns nitro (it refills by itself), V switches between two cameras behind the car and one on the bonnet, and E gets out once the car stands still. Wet ground has less grip. The headlights light the road at night. The car collides with buildings, trees and furniture; there is no traffic and no damage.

### Falling

The figure goes limp (`src/sim/ragdoll.ts`) with G, after a landing faster than 9 m/s, and in a crash above about 55 km/h, which throws the driver out. Normal jumps never cause it. It keeps the speed it had, collides with the ground, walls, benches and the car, and gets up by itself once it lies still. In the inside view the camera steps back meanwhile.

### Map and radar

On the map, the wheel or + and - zooms, dragging or the arrow keys move it. A click or Enter sets a waypoint, clicking it again or Delete removes it. The game then shows the shortest walking route on the map and on the radar, with the remaining distance; the waypoint disappears when you arrive. The list beside the map filters the kinds of places. Z changes the radar's range.

The menu's background is the game itself at blue hour: the player's figure stands on the start line before the floodlit Nagytemplom, and one endless camera take (`RING` in `src/sim/cinema.ts`) circles behind it without a cut. Play continues from that very picture: the title flies past the camera, day breaks (`daybreak` in `src/sim/sky.ts`) while the camera climbs over the Nagytemplom, dives between its towers, crosses the square and ends in the player's own eyes. Any key skips the flight. With reduced motion the menu shows a still view and Play cuts straight to the square.

Keys can be changed under Beállítások. In a window the browser keeps Ctrl+W for itself, so use C to crouch while walking, or go full screen.

### Trainer

F4 opens a menu for testing. Arrow keys or numpad 8, 2, 4, 6 move in it, Enter selects, Backspace goes back. W A S D keep working while it is open.

- Player: flight (look where you want to go, Space up, C down, Shift three times faster), walking through walls, endless stamina, ragdoll on hard falls on or off, falling down now, being thrown through the air, running speed, jump, gravity
- Camera: inside, outside, distant, front and bird's-eye view, field of view, body and HUD on or off
- Teleport: all twelve places, four high viewpoints, the current target, one saved position
- Car: brings the car to you or puts you into it, endless nitro, engine and grip
- Weather and hour: seven ready kinds of weather (after rain, clear, overcast, drizzle, rain, thunderstorm, fog), named hours or any half hour, a clock that runs, and haze, clouds, rain, wet ground, wind and lightning one by one
- World: speed of time, a world that stands still while you move, houses, trees and birds on or off
- Picture: reflections, bloom, shadows, culling behind houses and full detail on or off
- Testing: times the picture at six fixed places, live data with the slowest frame, a bug report for the clipboard (place, settings, machine, errors) and a jump back to the place in such a report, automatic tour, collision outlines, picture without HUD, mark or clear discoveries

A timed run helped by the trainer never counts as a record. All times of day use the same photographed sky with other light and colour. At night the Nagytemplom is floodlit in amber, worked out in the shader (`src/sim/materials.ts`) after a photograph. The 262 street lamps light the ground, walls and trees through one light map seen from above (`src/sim/lamplight.ts`), which stops at house walls, and about every third window is lit. The main menu keeps its blue hour.

### Picture

The default light is one warm sun 14 degrees above the horizon. Rain has not dried yet: one noise mask sets the roughness of the ground, about 0.85 where dry, about 0.45 where wet, so that stone only shimmers, and near 0 in puddles, the only real mirrors. Order of a frame: the city mirrored below the ground, the city with ambient occlusion, height fog with light rays, the temporal resolve, motion blur by the speed of each object, bloom of what is brighter than white, and the ACES curve with the colours of the hour last. Falling rain is drawn over the finished picture.

Rain wets all open ground, puts rings on standing water and brings its own sound. Exhaust, tyre smoke, spray, steam from drains and splashes share one store of 900 particles (`src/sim/puffs.ts`), so nothing is created while playing. Lamps and headlights show as cones of light, more clearly in rain and haze.

What a house hides is not drawn: `src/sim/occlusion.ts` sweeps the horizon from the viewer in every frame, using the solid walls in `public/data/occluders.bin`. The town is drawn in one batch per material, and trees further than 85 m (65 m on medium, 45 m on low) are flat pictures photographed while loading.

| Quality | Reflection | Fog with rays, motion blur, bloom, ambient occlusion |
| --- | --- | --- |
| High | 42% of the picture's size | yes |
| Medium | 30% | yes, fewer steps |
| Low | none, and less standing water | none, and no cones of light; rain and smoke are thinner |

Motion blur has its own slider under Beállítások and is off with reduced motion. Time per frame while driving on Hatvan utca at 1600 × 900 (one measurement, other programs running): high 12.5 ms, medium 11.5 ms, low 6.8 ms. That was before occlusion and batching; the times on foot since then are in [the design notes](docs/superpowers/specs/2026-12-26-culling-weather-night-design.md).

## Keys

None required. An optional Cesium ion 3D Tiles layer is configured through `.env.local`; see [.env.example](.env.example). It has **not been tested**, because no key was available.

## Structure

| Path | Content |
| --- | --- |
| `src/App.tsx`, `src/landing`, `src/ui` | main menu, loading screen, HUD, radar and map (both drawn by `atlas.ts` from the OpenStreetMap plan), pause, credits, interface sounds (synthesised in `sfx.ts`) |
| `src/sim/game.ts`, `gates.ts` | landmarks, timed routes, medals, saved progress (in the browser's local storage), light gates |
| `src/sim/Simulator.ts` | renderer, loading steps, quality levels, main loop |
| `src/sim/temporal.ts`, `sunshadow.ts` | draws fewer pixels and rebuilds the full picture from the last frames, holds 60 frames per second, tone curve; the city's shadow, renewed piece by piece |
| `src/sim/mirror.ts`, `post.ts` | reflection on wet ground, drawn every second frame unless the view turns quickly; fog, motion blur and bloom |
| `src/sim/occlusion.ts`, `src/sim/world/impostor.ts` | leaves out what houses hide; pictures of distant trees |
| `src/sim/ragdoll.ts` | the limp body: 17 points, bones, joint limits, collisions |
| `src/sim/trainer.ts`, `weather.ts` | what the trainer (F4) can do; kinds of weather and lightning |
| `src/sim/rain.ts`, `air.ts`, `puffs.ts`, `lamplight.ts` | falling rain; smoke, steam, splashes and cones of light; their particles; light of the street lamps |
| `src/sim/player.ts`, `collision.ts` | movement and collision |
| `src/sim/car.ts`, `src/sim/world/car.ts` | how the car drives; its model, flames and cameras |
| `src/sim/body.ts`, `shadow.ts` | the visible body, its gait and shadow |
| `src/sim/audio.ts`, `interact.ts` | sound layers, things to use and read about |
| `src/sim/world/map.ts`, `src/sim/materials.ts` | loads the Blender map, shows small parts only nearby, and shades it |
| `src/sim/world/` | also vegetation, birds, fountain jets |
| `blender/` | scripts that build the map in Blender; see [blender/README.md](blender/README.md) |
| `tools/` | scripts that generated the files in `public/` (Python and Node; only needed to rebuild the data) |

## Roads

The number of lanes comes from OpenStreetMap where it is tagged. The rest was counted by eye on aerial imagery and written into `data/lanes.json`; short side streets that could not be counted are estimated. `roads` in `public/data/city.json` says which is which for every street (`src`: `osm`, `imagery`, `estimated`). `tools/roads.py` turns lanes into carriageways, markings and arrows, `python tools/plan.py out.png x y metres` draws the result for checking, and `tools/survey.html` (dev server only) shows the aerial view under the street lines.

## Licence notes

The map data in `public/data` is © OpenStreetMap contributors, ODbL; `map.vdm` contains shapes derived from it. Some sound files are CC BY or CC BY-SA. Keep the credits panel if you publish the site.
