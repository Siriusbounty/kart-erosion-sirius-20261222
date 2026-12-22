# CRACKLINE GP — the track remembers every drift

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Siriusbounty/kart-erosion-sirius-20261222/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Siriusbounty/kart-erosion-sirius-20261222/reward.svg)

A top-down kart racer built for the [make.fun Best Kart Racer Game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600), with one twist no other kart game has: **the track is destructible, and you are the one destroying it.**

## The hook: Lap Erosion

Drift hard — sharp steering at high speed, or hold the drift button through a bend — and your tyres **tear the asphalt open**, leaving bright permanent fracture scars on your own racing line. On lap 1 that line is the fastest way around. But every new lap, all existing cracks **deepen one stage**: fresh scar → broken edge → open rubble hole. By lap 3, the perfect line you carved is a minefield that slows and shakes any kart that runs over it.

So every race becomes a decision:

- **Hammer lap 1** and spend laps 2–3 dodging your own wreckage.
- **Race the clean, wide line** — longer, but the surface stays honest.
- **Grab a ✚ Patch Kit** and repair the worst of the damage around you (patch kits get more common as track damage climbs).
- **Let rivals wreck their own lines** — the 7 AI drivers drift and tear the track too.

The HUD tracks it all: a live **TRACK DAMAGE %** meter, a crack map on the minimap, and a banner each lap as the damage deepens — *"LAP 2 — YOUR CRACKS DEEPEN."*

## How to play

Open `game/index.html` in any modern browser. No build step, no network, no dependencies — pure Canvas 2D and procedural WebAudio.

| Input | Action |
|---|---|
| `WASD` / Arrow keys | Drive, steer, brake/reverse |
| `Shift` / `Space` (while steering) | Drift — fast, and it tears the track |
| `E` / mouse click | Use held item |
| `Enter` / click START | Start the 3-lap race |
| `P` / `Esc` | Pause |
| `R` | Restart |
| `M` | Mute |

## What's in the race

- **8-kart grid** — you start 4th against VEX, MISO, JUNO, PICO, RUE, TAZO and NOVA, with live position (1st–8th), standings, lap counter, race clock, speedometer and minimap.
- **A real circuit** — hairpin, S-bends and a sweeping bottom curve defined by a sampled centerline; grass slows you, tyre walls bounce you back, and the checkered finish line counts every lap.
- **Four items** from spinning `?` boxes: ✚ **Patch Kit** (repairs cracks around you), ▲ **Turbo Pepper** (boost with flames), ● **Oil Slick** (spin-out trap), ◎ **Magnet Coin** (pulls coins in for speed snacks).
- **AI that races the system** — rivals follow personal racing lines, drift the fast bends (wrecking the track as they go), dodge open holes imperfectly, use items, and rubber-band gently.
- **Full race flow** — title screen, 3-2-1-GO countdown, lap banners, final-lap warning, and a results screen with position, time, coins and total track damage. Finish first and it's **YOU WIN**.
- **Procedural sound** — engine hum that follows your speed, drift crackle as asphalt tears, pickup chimes, boost whoosh and a finish fanfare. All synthesized, zero audio files.
- **Sunset circuit look** — teal/orange/cream palette, red-white kerbs, tyre stacks, cones, trees, skid marks, drift smoke and fracture scars bright enough to read at thumbnail size.

## Project layout

- `game/index.html` + `game/style.css` — page shell.
- `game/js/track.js` — circuit geometry (Catmull-Rom centerline, decorations, item/coin spots).
- `game/js/erosion.js` — the Lap Erosion system: tearing, deepening, hazards, patching, crack rendering.
- `game/js/karts.js` — kart physics (vector velocity, drift grip model) and AI drivers.
- `game/js/items.js` — item boxes, the four pickups, oil slicks.
- `game/js/audio.js` — procedural WebAudio.
- `game/js/render.js` — world, HUD, minimap, menu/countdown/results screens.
- `game/js/main.js` — race state machine, input, camera, particles, screenshot scenes (`#shot=grid|race|erosion|finish` simulate real gameplay and freeze on the moment).
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `screenshots/` — four real renders of the game: erosion cover, start grid, item racing, finish.

## License

MIT — see `LICENSE`.
