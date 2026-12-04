[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/imnotripper/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/imnotripper/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# STELLAR DRIFT — a survey game

Entry for [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

Pilot the survey skiff **SSV Kestrel** across Sector 7G. Visit seven named sites,
scan them, and file a procedural field report for each one in the Discovery Log.
Mine ore from asteroids, sell it at the waystations, and mind your fuel — thrust
is the only thing that spends it, and drifting home on fumes is a real way to lose.

## Play it

**Live demo:** https://imnotripper.github.io/best-space-exploration-game-20261204-1200/game/

Or locally, no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

Desktop Chrome, keyboard + mouse.

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust, turn, retro-brake (drift physics) |
| SPACE (hold) | Scan a planet or anomaly in range |
| E (hold) | Mine an ore rock / sell ore at a depot |
| Click | Set a nav target — the skiff autopilots there |
| R | Rescue when stranded out of fuel |
| M | Mute |

## The loop

1. **Fly** — thrust and drift across a 2600×1700 procedural star map with a
   minimap, route lines and an off-screen objective arrow.
2. **Scan** — hold SPACE near a named site; a scan takes ~1.4 s and writes a
   field report (surface, temperature, moons, anomaly) into the Discovery Log.
3. **Mine & trade** — ore rocks yield ore; waystations refuel you and buy ore
   at 3 credits a unit.
4. **Finish the dossier** — scan all 7 sites and the survey completes with a
   full dossier screen: every report, your time, credits and ore.

Anomalies (Meridian Shard, The Hollow Star) pay more and read stranger. Running
dry far from a waystation strands you — a rescue tug tows you back at half your ore.

## Screenshots

The four frames in `screenshots/` are real renders of this code in a browser,
staged by the game's own autopilot (`game/src/shots.js`, `?shot=start|play|survey|end&seed=1`).

## Layout

```
game/
  index.html          page + canvas
  src/
    config.js         tuning, site/asteroid/depot definitions
    random.js         seeded RNG (mulberry32)
    world.js          sector generation, physics, scan/mine/dock rules
    render.js         canvas painting: map, ship, HUD, log, minimap
    input.js          keyboard + click-to-navigate
    log.js            procedural Discovery Log entries
    shots.js          autopilot scenes for the screenshots
    main.js           fixed-step loop, sound, ?shot= staging
main.ts               hand-in program: copies game/ + screenshots/ to /output,
                      writes dossier.json with vendor/makefun-game.ts
serve.ts              tiny static server for local play
screenshots/         4 real gameplay frames (cover first)
vendor/makefun-game.ts  make.fun dossier library (kit, unchanged)
```

## License

MIT — see [LICENSE](LICENSE).
