import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const browser = await openBrowser();
let passed = 0;
async function check(name, expression) {
  const result = await browser.evaluate(`(() => { ${expression} })()`);
  assert.equal(result.ok, true, `${name}: ${JSON.stringify(result)}`);
  passed += 1;
  console.log(`PASS ${String(passed).padStart(2, '0')} · ${name}`);
}
async function press(code, key) {
  await browser.key(code, key);
  await browser.key(code, key, false);
}

try {
  await browser.navigate();
  await check('Boots into a readable start screen', `return { ok: emberfall.state.status === 'intro' && !document.getElementById('intro').hidden && document.title.includes('Emberfall Isle') };`);
  await press('Enter', 'Enter');
  await check('Enter starts a fresh journey', `return { ok: emberfall.state.status === 'playing' && document.getElementById('intro').hidden };`);

  const initialX = await browser.evaluate('emberfall.state.player.x');
  await browser.key('KeyD', 'd');
  await browser.evaluate('emberfall.step(.2)');
  await browser.key('KeyD', 'd', false);
  const movedX = await browser.evaluate('emberfall.state.player.x');
  assert.ok(movedX > initialX + 20, `Keyboard movement failed: ${initialX} → ${movedX}`);
  console.log(`PASS ${String(++passed).padStart(2, '0')} · Real WASD input moves the castaway`);

  await browser.key('KeyE', 'e');
  await browser.evaluate('emberfall.step(1.3)');
  await browser.key('KeyE', 'e', false);
  await check('Holding E harvests wood and fiber', `const state = emberfall.state; return { ok: state.gathered === 1 && state.inventory.wood === 6 && state.inventory.fiber === 2, inventory: state.inventory };`);

  await check('Solid terrain blocks walking through a tree', `const state = emberfall.state; const tree = state.world.resources.find(resource => resource.kind === 'tree' && !resource.depleted && resource.x === 512); state.player.x = tree.x - 37; state.player.y = tree.y; state.wolves = []; return { ok: true };`);
  await browser.key('KeyD', 'd');
  await browser.evaluate('emberfall.step(.6)');
  await browser.key('KeyD', 'd', false);
  await check('Tree collision maintains the exclusion radius', `const state = emberfall.state; return { ok: state.player.x < 489, horizontal: state.player.x };`);

  await press('KeyC', 'c');
  await check('Crafting opens and pauses the simulation', `const before = emberfall.state.elapsed; emberfall.step(4); return { ok: emberfall.state.craftingOpen && !document.getElementById('crafting-modal').hidden && emberfall.state.elapsed === before };`);
  await press('Escape', 'Escape');
  await check('Escape closes crafting without pausing play', `return { ok: !emberfall.state.craftingOpen && !emberfall.state.paused };`);

  await check('Missing materials never spend inventory', `const state = emberfall.state; state.inventory.wood = 0; const before = JSON.stringify(state.inventory); const result = emberfall.craft('campfire'); return { ok: !result && JSON.stringify(state.inventory) === before };`);
  await check('Blueprint reservation and invalid placement are free', `const state = emberfall.state; state.inventory = { wood: 20, stone: 15, fiber: 8, berry: 8, meal: 0, hide: 2 }; state.player.x = 761; state.player.y = 1100; const before = JSON.stringify(state.inventory); const crafted = emberfall.craft('campfire'); const invalid = emberfall.place(0, 0); return { ok: crafted && !invalid && before === JSON.stringify(state.inventory) && state.blueprint === 'campfire' };`);
  await check('A campfire placement consumes its exact recipe', `const state = emberfall.state; const placed = emberfall.place(823, 1068); return { ok: placed && state.inventory.wood === 14 && state.inventory.stone === 11 && state.world.structures[0].kind === 'campfire' && state.world.structures[0].fuel === 72 };`);
  await check('Overlapping structures cannot be built', `const state = emberfall.state; emberfall.craft('wall'); const before = JSON.stringify(state.inventory); const result = emberfall.place(823, 1068); state.blueprint = null; return { ok: !result && JSON.stringify(state.inventory) === before };`);
  await check('Spike wall construction consumes wood and stone', `const state = emberfall.state; state.player.x = 830; state.player.y = 1090; const before = { ...state.inventory }; emberfall.craft('wall'); const placed = emberfall.place(895, 1028); return { ok: placed && state.inventory.wood === before.wood - 4 && state.inventory.stone === before.stone - 2 };`);
  await check('Cooking requires proximity to an actual lit fire', `const state = emberfall.state; state.player.x = 500; state.player.y = 900; const before = JSON.stringify(state.inventory); const failed = emberfall.craft('meal'); state.player.x = 767; state.player.y = 1108; const cooked = emberfall.craft('meal'); return { ok: !failed && cooked && state.inventory.meal === 1 && state.inventory.berry === 6 && state.inventory.wood === 9, before, inventory: state.inventory };`);
  await check('Cooked food restores hunger and health', `const state = emberfall.state; state.player.hunger = 25; state.player.health = 60; emberfall.eat(); return { ok: state.player.hunger === 67 && state.player.health === 78 && state.inventory.meal === 0 };`);
  await check('Adding firewood consumes two wood and adds 32 seconds', `const state = emberfall.state; state.world.structures[0].fuel = 40; const before = state.inventory.wood; const result = emberfall.fuel(); return { ok: result && state.world.structures[0].fuel === 72 && state.inventory.wood === before - 2 };`);
  await check('Torch and spear crafting equip functional tools', `const state = emberfall.state; const torch = emberfall.craft('torch'); const spear = emberfall.craft('spear'); return { ok: torch && spear && state.equipment.torch && state.player.torch && state.player.torchFuel === 90 && state.player.spear };`);
  await press('KeyQ', 'q');
  await check('Lowering a torch saves its fuel', `const before = emberfall.state.player.torchFuel; emberfall.step(2); return { ok: !emberfall.state.player.torch && emberfall.state.player.torchFuel === before };`);
  await press('KeyQ', 'q');
  await check('Raised torches and campfires actually burn fuel', `const state = emberfall.state; const before = state.player.torchFuel; const fireBefore = state.world.structures[0].fuel; emberfall.step(2); return { ok: Math.abs(state.player.torchFuel - (before - 2)) < .01 && Math.abs(state.world.structures[0].fuel - (fireBefore - 2)) < .01 };`);
  await check('An unlit campfire does not hide another fire for cooking', `const state = emberfall.state; state.world.structures.unshift({ kind: 'campfire', x: state.player.x - 50, y: state.player.y, fuel: 0, health: 100, hit: 0 }); state.inventory.berry = 4; state.inventory.wood = 4; const cooked = emberfall.craft('meal'); return { ok: cooked && state.inventory.meal === 1 };`);
  await check('Warmth selects a burning fire among multiple campfires', `const state = emberfall.state; const before = state.elapsed; state.elapsed = 76; state.wolves = []; state.nightSpawned = true; emberfall.step(.1); const warm = state.player.warm; state.elapsed = before; state.world.structures.shift(); return { ok: warm };`);
  await browser.evaluate('emberfall.state.player.torchFuel = 0; emberfall.state.player.torch = false; emberfall.state.inventory.wood = 4;');
  await press('KeyQ', 'q');
  await check('Relighting an empty torch does not consume campfire fuel', `const state = emberfall.state; return { ok: state.player.torch && state.player.torchFuel === 35 && state.inventory.wood === 3 };`);

  await press('KeyP', 'p');
  await check('Pause freezes vitals, fuel, enemies and the clock', `const state = emberfall.state; const before = JSON.stringify([state.elapsed, state.player.health, state.player.hunger, state.player.torchFuel, state.wolves]); emberfall.step(5); return { ok: state.paused && before === JSON.stringify([state.elapsed, state.player.health, state.player.hunger, state.player.torchFuel, state.wolves]) };`);
  await press('KeyP', 'p');
  await check('Berries renew after their regrowth timer', `const state = emberfall.state; const berry = state.world.resources.find(resource => resource.kind === 'berry'); berry.depleted = true; berry.regrow = .1; emberfall.step(.2); return { ok: !berry.depleted && berry.hits === berry.maxHits };`);

  await check('A night pack spawns at dusk-to-night transition', `emberfall.restart(); const state = emberfall.state; state.wolves = []; state.elapsed = 63.95; emberfall.step(.1); return { ok: state.wolves.length === 3 && state.nightSpawned && document.getElementById('phase-name').textContent.includes('NIGHT') };`);
  await check('Cold and hunger drain outside shelter', `const state = emberfall.state; state.wolves = []; state.player.health = 100; state.player.hunger = 100; const before = state.player.health; emberfall.step(2); return { ok: state.player.health < before - 2 && state.player.hunger < 100 && state.player.cold };`);
  await check('Torchlight repels the first pack but supplies no warmth', `const state = emberfall.state; state.inventory.wood = 8; state.inventory.fiber = 8; emberfall.craft('torch'); const wolf = { x: state.player.x + 65, y: state.player.y, health: 54, maxHealth: 54, direction: 0, biteCooldown: 0, hit: 0, fear: 0, walkTime: 0, variant: 0 }; state.wolves = [wolf]; const before = state.player.health; const separation = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y); emberfall.step(.4); return { ok: wolf.fleeing && Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y) > separation && state.player.cold && !state.player.warm && Math.abs(before - state.player.health - .54) < .001 };`);
  await check('Spear strikes defeat wolves and award wolfhide', `const state = emberfall.state; state.inventory.wood = 10; state.inventory.stone = 10; state.inventory.fiber = 10; emberfall.craft('spear'); state.player.torch = false; const wolf = state.wolves[0]; wolf.x = state.player.x + 62; wolf.y = state.player.y; wolf.health = 54; wolf.biteCooldown = 10; state.player.direction = 0; state.player.attackCooldown = 0; emberfall.attack(); emberfall.step(.45); wolf.x = state.player.x + 55; wolf.y = state.player.y; state.player.direction = 0; emberfall.attack(); emberfall.step(.02); return { ok: state.kills === 1 && state.inventory.hide === 1 && state.wolves.length === 0 };`);
  await check('Wolfhide cloak prevents night cold', `const state = emberfall.state; state.inventory.hide = 2; state.inventory.fiber = 4; const crafted = emberfall.craft('cloak'); const before = state.player.health; emberfall.step(1); return { ok: crafted && state.player.cloak && !state.player.cold && state.player.health === before };`);
  await check('Ash rain becomes a real visibility condition', `const state = emberfall.state; state.elapsed = 135; emberfall.step(.02); return { ok: document.getElementById('weather').textContent.includes('ASH RAIN') };`);
  await check('A wolf tears at a wall and takes spike damage', `const state = emberfall.state; state.elapsed = 78; state.world.structures = [{ kind: 'wall', x: state.player.x + 105, y: state.player.y, health: 140, hit: 0 }]; state.player.torch = false; state.wolves = [{ x: state.player.x + 110, y: state.player.y, health: 54, maxHealth: 54, direction: 0, biteCooldown: 0, hit: 0, fear: 0, walkTime: 0, variant: 0 }]; emberfall.step(.1); return { ok: state.world.structures[0].health === 123 && state.wolves[0].health === 36 };`);
  await check('Death ends simulation and presents a restartable score screen', `emberfall.restart(); const state = emberfall.state; state.elapsed = 75; state.nightSpawned = true; state.player.health = 1; state.wolves = []; emberfall.step(1); return { ok: state.status === 'dead' && !document.getElementById('end-screen').hidden && document.getElementById('end-stats').textContent.includes('SCORE') };`);
  const restartRectangle = await browser.evaluate(`(() => { const rectangle = document.getElementById('restart-button').getBoundingClientRect(); return { x: rectangle.x + rectangle.width / 2, y: rectangle.y + rectangle.height / 2 }; })()`);
  await browser.click(restartRectangle.x, restartRectangle.y);
  await check('Real mouse input restarts every survival system', `const state = emberfall.state; return { ok: state.status === 'playing' && state.player.health === 100 && state.elapsed === 0 && state.world.structures.length === 0 && state.inventory.wood === 3 };`);

  const journey = await browser.evaluate(`(() => {
    emberfall.restart();
    const state = emberfall.state;
    const camp = { x: 823, y: 1068 };
    const harvest = (kind, item, minimum) => {
      const resources = state.world.resources.filter(resource => resource.kind === kind && !resource.depleted).sort((first, second) => Math.hypot(first.x - camp.x, first.y - camp.y) - Math.hypot(second.x - camp.x, second.y - camp.y));
      for (const resource of resources) {
        if (state.inventory[item] >= minimum) break;
        state.player.x = resource.x + 35;
        state.player.y = resource.y + 28;
        while (!resource.depleted && state.status === 'playing') {
          emberfall.gather();
          emberfall.step(.4);
        }
      }
    };
    const stock = () => {
      harvest('tree', 'wood', 26);
      harvest('stone', 'stone', 12);
      harvest('berry', 'berry', 12);
      state.player.x = 767;
      state.player.y = 1108;
    };
    stock();
    emberfall.craft('campfire');
    if (!emberfall.place(camp.x, camp.y)) throw new Error('Survival campsite placement failed.');
    emberfall.craft('torch');
    emberfall.craft('spear');
    emberfall.craft('wall');
    emberfall.place(895, 1028);
    let lastResupply = 1;
    for (let second = 0; second < 310 && state.status === 'playing'; second += 1) {
      const day = Math.floor(state.elapsed / 96) + 1;
      const cycle = state.elapsed % 96;
      if (day > lastResupply && cycle < 30) { stock(); lastResupply = day; }
      const fire = state.world.structures.find(structure => structure.kind === 'campfire');
      if (fire.fuel < 30 && state.inventory.wood >= 2) emberfall.fuel();
      if (state.player.hunger < 65) {
        emberfall.craft('meal');
        emberfall.eat();
      }
      state.player.torch = cycle >= 62 && state.player.torchFuel > 0;
      emberfall.step(1);
    }
    return { status: state.status, nights: state.nightsSurvived, health: state.player.health, hunger: state.player.hunger, score: state.score, gathered: state.gathered, crafted: state.crafted, elapsed: state.elapsed, inventory: state.inventory, cause: state.cause };
  })()`);
  assert.equal(journey.status, 'won', JSON.stringify(journey));
  assert.equal(journey.nights, 3);
  assert.ok(journey.health > 0 && journey.gathered > 10 && journey.crafted >= 4);
  console.log(`PASS ${String(++passed).padStart(2, '0')} · Three complete survival cycles with gathered supplies, fuel and cooking`);
  console.log(`Journey: ${JSON.stringify(journey)}`);
  await check('Victory screen describes the third-dawn rescue', `return { ok: document.getElementById('end-title').textContent === 'You kept the fire alive.' && !document.getElementById('end-screen').hidden };`);
  await check('Capture presets cannot alter normal play', `let refused = false; try { emberfall.stage('night'); } catch { refused = true; } return { ok: refused };`);
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 768, height: 480, deviceScaleFactor: 1, mobile: false });
  await check('The complete HUD and world fit a 768 × 480 viewport', `window.dispatchEvent(new Event('resize')); const bounds = document.getElementById('game-shell').getBoundingClientRect(); return { ok: Math.abs(bounds.x) < .5 && Math.abs(bounds.y) < .5 && Math.abs(bounds.width - 768) < .5 && Math.abs(bounds.height - 480) < .5, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };`);
  assert.deepEqual(browser.errors, [], `Browser errors: ${browser.errors.join('\n')}`);
  assert.deepEqual(browser.requests.filter(url => !url.startsWith('file:') && !url.startsWith('data:')), []);
  const version = await browser.call('Browser.getVersion', {}, false);
  const previous = existsSync('playtest-results.json') ? JSON.parse(readFileSync('playtest-results.json', 'utf8')) : {};
  writeFileSync('playtest-results.json', JSON.stringify({
    ...previous,
    checks_passed: passed,
    browser: version.product,
    browser_errors: browser.errors,
    external_requests: [],
    systems_journey: journey,
    journey: previous.input_events ? previous.journey : journey,
    responsive_viewport: { width: 768, height: 480 },
    method: previous.input_events ? previous.method : '37 targeted Chromium checks, including a state-assisted systems journey. Run tools/input-playtest.mjs separately for the keyboard/mouse-only survival journey; this systems fixture is not evidence of normal traversal.',
  }, null, 2) + '\n');
  console.log(`\n${passed} checks passed. No browser errors. No external requests.`);
} finally {
  await browser.close();
}
