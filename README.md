# VENDORDEB

A first-person walk around Kossuth tér, the Reformed Great Church and Piac utca in Debrecen, in the browser. The interface is Hungarian.

It is a custom reconstruction from OpenStreetMap data and freely licensed photographs, not photogrammetry. [docs/ASSETS.md](docs/ASSETS.md) lists every asset, its licence, and which parts are real and which are estimated.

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
| W A S D | walk |
| Mouse | look (drag with the button held if the browser refuses to capture the mouse) |
| Shift | walk faster |
| Esc | pause, release the mouse, settings |
| H | show or hide the controls |
| F2 | frame rate |

## Keys

None required. An optional Cesium ion 3D Tiles layer is configured through `.env.local`; see [.env.example](.env.example). It has **not been tested**, because no key was available.

## Structure

| Path | Content |
| --- | --- |
| `src/App.tsx`, `src/landing`, `src/ui` | landing page, loading screen, HUD, pause, credits |
| `src/sim/Simulator.ts` | renderer, loading steps, quality levels, main loop |
| `src/sim/player.ts`, `collision.ts` | movement and collision |
| `src/sim/world/` | church, buildings, ground, furniture, monuments, vegetation, birds |
| `src/data-facades.ts` | which photograph belongs to which wall |
| `tools/` | scripts that generated the files in `public/` (Python and Node; only needed to rebuild the data) |

## Licence notes

The map data in `public/data` is © OpenStreetMap contributors, ODbL. Facade textures keep the Creative Commons licence of their photograph, several of them share-alike. Keep the credits panel if you publish the site.
