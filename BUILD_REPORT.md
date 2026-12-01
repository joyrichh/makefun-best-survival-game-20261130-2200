# Emberfall Isle — build-only handoff

## Delivered

- Original 2D canvas survival game: seeded volcanic island, day/dusk/night/dawn,
  gathering, six crafting recipes, building, fuel, cooking, hunger, stamina,
  cold, ash rain, light-avoiding ember-wolves, spear combat and destructible walls.
- Three 96-second cycles lead to rescue; death and victory both have score
  screens and a working restart. Crafting, pause, and tab-away freeze time.
- All game source and `main.ts` are authored for this entry. No starter game
  logic, art or screenshots were copied. The required dossier library alone
  is copied unchanged from the kit and its SHA-256 was compared directly.
- No engine, package installation, build step, remote asset or runtime network API.

## Browser validation

**37 checks pass** in HeadlessChrome/159.0.8154.6, with zero browser errors
and zero external requests. The checks exercise real keyboard and mouse input,
gathering, collision, recipes, invalid placements, cooking, hunger, fuel,
torch avoidance, cold, spike damage, combat, regrowth, pause, death, restart,
rescue, staging isolation, and a complete 768 × 480 viewport.

The full-loop controller survives all three nights using gathered supplies,
real crafting, cooking and firewood consumption: **100 health, 3 nights,
29 resource harvests, 7 crafts, score 1,493**. Targeted tests set up edge-case
states; the full-loop controller repositions between resources but never
injects resources or health. Details: `playtest-results.json`.

Local listening ports are blocked in this sandbox (`listen EPERM`). Browser
verification therefore opens the actual static files with Chromium's local
file-access flag. The optional, single-process IPC compatibility mode used
here is documented in `README.md`; it does not enable network access and is
not part of the game or dossier. `serve.ts` is supplied for normal static
HTTP play, but its HTTP listener could not be exercised in this sandbox.

## Screenshots

Four unedited, native **1200 × 750 JPEG browser captures**, each below 256 KiB:

| Screenshot | Scene | Bytes |
| --- | --- | ---: |
| `01-day-gather.jpg` | Gathering, supplies, built camp, daytime wolf | 172,434 |
| `02-night-wolves.jpg` | Torch, fire, barricades, wolf pack, ash rain | 137,528 |
| `03-crafting.jpg` | Six-recipe workbench, materials, first night survived | 158,632 |
| `04-threat.jpg` | Spear strike, damaged wolf, low health and fuel | 132,328 |

All four were visually inspected at full size and at 768 × 480. Additional
real browser previews are in `tools/previews/`, not in the handed-in output.
Only `?capture=1` enables the in-game scene presets. Presets use the real
crafting, placement and gathering implementations, not a separate renderer.

## Dossier

`MAKEFUN_OUTPUT_DIR=out node main.ts` is run twice by
`node tools/verify-output.mjs`; every output file's name and SHA-256 matches
between the runs. The dossier is also rebuilt independently with the kit
library and compared byte for byte.

- Game: **17 files, 19 entries, 110,170 bytes**.
- Output: **26 entries**, including four screenshots and `dossier.json`.
- Dossier: **915,840 bytes**, below the 1.5 MiB limit.
- SHA-256: `c03c24d09b2a4c4890d8362ddb147c2051192a45ab3a61e14edf6bba8e898b62`.
- Plain-file, path, local-reference, screenshot size/dimension, output-budget,
  vendor-digest and dossier-equality assertions pass. See `verification.json`.

This is local validation, **not a kit check**. No Git operations, repository
creation, bundle, submission or external reviewer were invoked. Submission
badges, repository metadata, timing and holds are left untouched.

## Task-observer notes

The installed task-observer v3.12.0 skill was read directly. Its shared
session-start and checkpoint logs are outside the writable entry sandbox,
so that protocol and shared observation logging were not completed. No skill
observation records or global checkpoint updates were written.
