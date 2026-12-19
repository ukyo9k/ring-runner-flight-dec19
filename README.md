# Ring Runner — Coastal Sortie

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/ukyo9k/ring-runner-flight-dec19/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/ukyo9k/ring-runner-flight-dec19/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A flight game built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

Thread ten golden rings over a hand-built island — the bay, the lighthouse,
patchwork fields, a river valley and a snow-capped ridge with wind turbines —
then bring the little red-and-white tourer home to Runway 36. Chase view or
cockpit, a full HUD (compass tape, speed and altitude tapes, throttle, fuel
and airframe), stalls that drop the nose, fuel that burns, and landings
judged on how gently the wheels meet the asphalt.

![Ring Runner cover](screenshots/1-cover.jpg)

## Missions

1. **Ring Course** — ten rings, timed, centred and fast scores most; finish
   by landing on Runway 36.
2. **Coastal Delivery** — take off, thread six rings to the lighthouse and
   back on a tight fuel budget, then land gently.
3. **Free Flight** — no clock, full tank; buzz the turbines and practise.

## How to fly

- **↑ / ↓** pitch, **← / →** bank and turn, **A / D** rudder
- **Shift / Ctrl** throttle, **Space** brakes, **F** flaps, **G** gear
- **Mouse drag** steers, **wheel** works the throttle
- **C** cockpit / chase view, **P** pause, **M** sound, **Esc** hangar
- Slow flight stalls; terrain, low-fuel and gear warnings flash on the HUD.
- Engine, wind and chimes are synthesised live with WebAudio — no audio files.

## About the build

Everything is original code in `game/src/`, split by job: `world.js` (the
island heightfield, ring course and landmarks), `flight.js` (the flight
model), `render3d.js` (a small software 3D renderer on a 2D canvas — sky,
fogged terrain, runway, rings), `aircraft.js` (the chase-view aeroplane and
the lit cockpit), `hud.js`, `input.js`, `audio.js` and `missions.js`. No
libraries, no image or sound assets, no network requests: serve `game/` with
any static server and fly.

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
