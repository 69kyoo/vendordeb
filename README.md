# VENDORDEB

A first-person free-running game around Kossuth tér, the Reformed Great Church and Piac utca in Debrecen, in the browser. Explore freely and discover twelve real landmarks, or race against your own best time on four routes. The interface is Hungarian.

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
| W A S D | move |
| Mouse | look (drag with the button held if the browser refuses to capture the mouse) |
| Left Shift | sprint while held |
| R | switch between walking and running |
| Space | jump, or vault a hedge, flower bed or fence in front of you |
| Left Ctrl or C | crouch, or slide when sprinting |
| E | sit down, read about a monument |
| M | map |
| T | restart the timed run |
| Esc | pause menu |
| H | show or hide the controls |
| F2 | frame rate |

Keys can be changed under Beállítások. In a window the browser keeps Ctrl+W for itself, so use C to crouch while walking, or go full screen.

## Keys

None required. An optional Cesium ion 3D Tiles layer is configured through `.env.local`; see [.env.example](.env.example). It has **not been tested**, because no key was available.

## Structure

| Path | Content |
| --- | --- |
| `src/App.tsx`, `src/landing`, `src/ui` | main menu, loading screen, HUD, radar and map, pause, credits, interface sounds (synthesised in `sfx.ts`) |
| `src/sim/game.ts`, `gates.ts` | landmarks, timed routes, medals, saved progress (in the browser's local storage), light gates |
| `src/sim/Simulator.ts` | renderer, loading steps, quality levels, main loop |
| `src/sim/player.ts`, `collision.ts` | movement and collision |
| `src/sim/body.ts`, `shadow.ts` | the visible body, its gait and shadow |
| `src/sim/audio.ts`, `interact.ts` | sound layers, things to use and read about |
| `src/sim/world/` | church, buildings, ground, furniture, monuments, vegetation, birds |
| `src/data-facades.ts` | which photograph belongs to which wall |
| `tools/` | scripts that generated the files in `public/` (Python and Node; only needed to rebuild the data) |

## Licence notes

The map data in `public/data` is © OpenStreetMap contributors, ODbL. Facade textures keep the Creative Commons licence of their photograph, several of them share-alike. Some sound files are CC BY or CC BY-SA too. Keep the credits panel if you publish the site.
