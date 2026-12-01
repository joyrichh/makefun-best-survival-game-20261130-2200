# Emberfall Isle — 3-night survival, 6 recipes, fuel-driven light, wolf packs, cooking and destructible barricades

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/joyrichh/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/joyrichh/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An offline Make.Fun entry for [best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200), authored for repository `joyrichh/makefun-best-survival-game-20261130-2200`.

The exact submission title is stored in `submission-title.txt`; no submission is made by the local tools.

An original, offline, top-down canvas survival game. Gather wood, stone,
fiber and berries during the day. Craft a campfire, torch, stone spear,
spike walls, cooked food and a wolfhide cloak. Feed the fire, manage hunger,
and keep the ember-wolves beyond the light. Ash rain rolls across the island.
Survive three 96-second day/night cycles to meet the rescue ship at dawn.

## Play

Requires Node.js 22.18 or newer and a desktop browser. No packages, build
step, engine, downloaded assets, or network connection are needed.

```sh
node serve.ts
```

Open `http://127.0.0.1:8080`. Any static server rooted at `game/` also works.
The game deliberately uses local JavaScript modules: serve the files over
HTTP rather than double-clicking the HTML file.

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint; spends stamina |
| E (hold), or click a nearby resource | Gather |
| Mouse | Aim |
| Space (hold), or click a nearby wolf | Attack |
| C / Tab | Craft and build; planning pauses time |
| Click after selecting a structure | Place on clear ground within reach |
| Escape | Cancel blueprint, close crafting, or pause |
| Q | Raise / lower torch; relight an empty torch with 1 wood |
| R | Eat a cooked meal, or a berry if no meal is available |
| F | Add 2 wood to a nearby fire, otherwise 1 wood to your torch |
| P | Pause / resume |
| ♪ button | Enable optional, code-synthesized sound |

### A fighting chance

Start with a few washed-up supplies. Chop a tree, mine a stone, and pick
berries. A campfire costs **6 wood + 4 stone**; a torch costs **2 wood + 2
fiber**. Night begins after 64 seconds. A fire warms you and repels wolves,
but it burns fuel. A torch travels with you but gives no warmth; night-two
and night-three packs brave torchlight. Keep a fire fueled and gather food:
the starting berries cannot feed you for three nights. Two
berries cooked with one wood at a lit fire give more nutrition and healing
than raw berries. Wolfhide can become a cold-proof cloak. Spike walls
block wolves and injure them, but eventually break.

On Ember Slope, the geothermal vent offers fuel-free warmth within 98 world
pixels, but its glowing 26-pixel core burns for 9 health per second. The vent
does not cook food or repel wolves. Use the rim as a risky travel refuge,
not a replacement for a prepared camp.

Death shows your score, wolves defeated and nights survived. The third
dawn is a win. Restart returns every system to a fresh, deterministic island.
Switching away pauses the game; crafting also pauses the simulation.

## Source map

- `world.js`: seeded island, renewable berries, resource and structure state.
- `player.js`: collision, movement, stamina, gathering, hunger, cold, food, fuel.
- `day-night.js`: 96-second day/dusk/night/dawn loop, ash weather, three-night rescue.
- `crafting.js`: six recipes, affordability, campfire cooking, placement validation.
- `wolves.js`: night packs, light avoidance, charges, wall attacks, spear combat.
- `terrain-art.js`, `sprite-art.js`, `render.js`: original procedural pixel artwork and lighting.
- `hud.js`, `icons.js`, `input.js`, `audio.js`: interface, original icons, controls, synthesized effects.
- `staging.js`: opt-in capture presets using real crafting, placement and gathering systems.
- `main.js`: boot, input routing, simulation and render loop.

All game art and logic are authored for this entry. Only
`vendor/makefun-game.ts`, the required dossier library, is copied unchanged
from the competition kit. No starter game source or screenshots are used.

## Local verification and screenshots

```sh
node tools/playtest.mjs
node tools/capture.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts
node tools/verify-output.mjs
```

Browser tools use Node's standard library and the Chrome DevTools Protocol;
no browser automation dependency is installed. Set `CHROME_PATH` to a
Chromium executable if the cached headless-shell path is unavailable.
The tools use Chromium's offline file-access flag, so they also run in
sandboxes that forbid listening on a local HTTP port.
For this VM's socket-syscall restrictions, use
`EMBERFALL_OFFLINE_IPC=1 node tools/playtest.mjs` and
`EMBERFALL_OFFLINE_IPC=1 node tools/capture.mjs --previews`.
That optional mode compiles `tools/offline-ipc.c` in a temporary directory:
it emulates descriptor passing **within one browser process** using existing
local socketpairs and read/write. It does not enable TCP, DNS, connections,
or network access. The compatibility helper is not part of the game or output.
Captures are four **unedited 1200 × 750 JPEG browser renders**: daytime
gathering, night defense, crafting, and close combat. Scene staging is only
available when opened with `?capture=1`; normal play never uses those presets.

`main.ts` only copies the local game and screenshots to `MAKEFUN_OUTPUT_DIR`
(default `/output`) and writes the canonical dossier. It never contacts the
network. The verification script runs it twice and compares every output
file's bytes and an independently rebuilt dossier. It is not the kit's check.

Built for [make.fun's survival-game competition](https://make.fun/c/best-survival-game-20261130-2200).
This is a **build-only** entry: no repository, competition check, bundle, or
submission is created by these tools. The bounty, rank and reward badges are
already present above. Account eligibility and submission are not validated
by this fix-only pass. Licensed under MIT.
