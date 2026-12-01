# Scrapyard Salvage — Kestrel-9

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/akhmadfitriyanramadhan23-wq/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/akhmadfitriyanramadhan23-wq/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Captain Vega flies the salvage skiff **Kestrel-9** through the derelict orbital scrapyard of
the Meridian Ring, harvesting glowing cores from wrecked drones while rival salvagers try to
take them first. Six named sectors, one boss, and a scrapyard that pays in cores.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open `game/index.html` in a
desktop browser. No network needed — everything runs offline from the files.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Fly the Kestrel-9 |
| Mouse | Aim |
| Click / Space | Fire |
| 1 / 2 / 3 (or click a row) | Buy in the shop |
| Enter | Launch / restart |
| P | Pause |
| M | Mute |

## The campaign — 6 sectors

1. **Drift Gate** — tutorial mix vs SCRAPJACK
2. **Rust Flats** — asteroid belt lanes vs RUSTJAW
3. **The Shattered Yards** — minefields vs MINEMOTHER
4. **Minefield of Saint Anselm** — dense mines, fast drones vs SAINT ANSELM
5. **Wreck of the Halcyon** — heavy drones under a solar flare vs HALCYON GHOST
6. **The Core Vault** — boss fight vs **SCRAPQUEEN-9**, sweeping arms and drone spawns

## Systems

- **Combat** — drones patrol, chase and flee; the boss has three phases.
- **Salvage economy** — destroyed drones and asteroids drop glowing cores worth credits.
  Between waves the shop opens: Hull Plating, Magnet Coil, Spread Shot. Net payout
  (gross cores − spent) is always visible.
- **Combo chain** — kills and pickups within 3 s raise the multiplier x1 → x8; the meter
  drains visibly.
- **Hazards** — drifting asteroids, proximity mines that blink, arm and explode, and a solar
  flare event in sector 5 that tints the screen and surges spawns.
- **Hull / lives** — 3 hull pips; a hit costs 1 hull plus brief invulnerability and screen
  shake; 0 hull ends the run with a game-over screen showing the final score, best score
  and sector reached.

## Sound

All sound effects are synthesised live with WebAudio (shoot blip, pickup chime, explosion,
buy cha-ching, wave-clear fanfare) — no audio files. M toggles mute.

## Files

- `game/index.html` — the page, 1280×720 canvas
- `game/src/config.js` — tuning, sectors, rivals, shop
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/audio.js` — WebAudio synth SFX
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — pure game logic (DOM-free, Node-testable)
- `game/src/render.js` — canvas drawing, HUD, side panel, screens
- `game/src/shots.js` — deterministic staged screenshot scenes
- `game/src/main.js` — game loop and screen state machine
- `main.ts` — hands the game in (`MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `serve.ts` — tiny static server for local play
