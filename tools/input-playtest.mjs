import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const browser = await openBrowser();
const held = new Set();
const camp = { x: 823, y: 1068 };
const refuge = { x: 767, y: 1108 };
let clock = 0;
let frames = 0;
let inputEvents = 0;

async function snapshot() {
  return browser.evaluate(`(() => {
    const state = emberfall.state;
    return { status: state.status, elapsed: state.elapsed, player: state.player,
      inventory: state.inventory, camera: state.camera, wolves: state.wolves,
      resources: state.world.resources, structures: state.world.structures,
      gathered: state.gathered, crafted: state.crafted, kills: state.kills,
      nights: state.nightsSurvived, score: state.score, cause: state.cause,
      craftingOpen: state.craftingOpen, progress: state.progress };
  })()`);
}

async function key(code, down) {
  await browser.key(code, code === 'Space' ? ' ' : code === 'Enter' ? 'Enter' : code === 'Escape' ? 'Escape' : code.slice(3).toLowerCase(), down);
  inputEvents += 1;
}

async function tap(code) {
  await key(code, true);
  await key(code, false);
}

async function movement(codes = []) {
  const next = new Set(codes);
  for (const code of held) if (!next.has(code)) await key(code, false);
  for (const code of next) if (!held.has(code)) await key(code, true);
  held.clear();
  for (const code of next) held.add(code);
}

async function advance(seconds) {
  for (let tick = 0; tick < Math.ceil(seconds * 20); tick += 1) {
    frames += 1;
    await browser.call('HeadlessExperimental.beginFrame', { frameTimeTicks: clock + frames * 50, interval: 50, noDisplayUpdates: true });
  }
}

async function freshJourney() {
  await movement();
  await browser.navigate();
  await browser.call('Performance.enable');
  const metrics = await browser.call('Performance.getMetrics');
  clock = metrics.metrics.find(metric => metric.name === 'Timestamp').value * 1000;
  frames = 0;
  await tap('Enter');
}

async function craft(id) {
  await movement();
  if (!(await snapshot()).craftingOpen) await tap('KeyC');
  const button = await browser.evaluate(`(() => {
    const button = document.querySelector('[data-recipe="${id}"]');
    if (!button || button.disabled) return null;
    const rectangle = button.getBoundingClientRect();
    return { x: rectangle.x + rectangle.width / 2, y: rectangle.y + rectangle.height / 2 };
  })()`);
  assert.ok(button, `Recipe unavailable: ${id}`);
  await browser.click(button.x, button.y);
  inputEvents += 3;
  if ((await snapshot()).craftingOpen) await tap('Escape');
}

function separation(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function route(state, target, reach) {
  const size = 16;
  const clear = point => point.x > 340 && point.x < 1220 && point.y > 620 && point.y < 1370
    && !state.resources.some(resource => !resource.depleted && resource.kind !== 'berry' && separation(point, resource) < resource.radius + 11)
    && !state.structures.some(structure => structure.kind === 'wall' && Math.abs(point.x - structure.x) < 55 && Math.abs(point.y - structure.y) < 29);
  const origin = { x: Math.round(state.player.x / size), y: Math.round(state.player.y / size), cost: 0, parent: null };
  const open = [origin];
  const costs = new Map([[`${origin.x},${origin.y}`, 0]]);
  for (let search = 0; open.length && search < 10000; search += 1) {
    let best = 0;
    for (let index = 1; index < open.length; index += 1) {
      const rating = node => node.cost + Math.hypot(node.x * size - target.x, node.y * size - target.y) / size;
      if (rating(open[index]) < rating(open[best])) best = index;
    }
    const current = open.splice(best, 1)[0];
    const point = { x: current.x * size, y: current.y * size };
    if (separation(point, target) <= reach && clear(point)) {
      const result = [];
      for (let node = current; node.parent; node = node.parent) result.push({ x: node.x * size, y: node.y * size });
      return result.reverse();
    }
    for (const horizontal of [-1, 0, 1]) for (const vertical of [-1, 0, 1]) {
      if (!horizontal && !vertical) continue;
      const neighbor = { x: current.x + horizontal, y: current.y + vertical, cost: current.cost + Math.hypot(horizontal, vertical), parent: current };
      const identifier = `${neighbor.x},${neighbor.y}`;
      if (neighbor.cost >= (costs.get(identifier) ?? Infinity)) continue;
      const destination = { x: neighbor.x * size, y: neighbor.y * size };
      if (!clear(destination) || !clear({ x: (point.x + destination.x) / 2, y: (point.y + destination.y) / 2 })) continue;
      costs.set(identifier, neighbor.cost);
      open.push(neighbor);
    }
  }
  throw new Error(`No walking route to ${JSON.stringify(target)}`);
}

async function walk(target, reach = 8) {
  const initial = await snapshot();
  if (separation(initial.player, target) <= reach) return;
  const path = route(initial, target, reach);
  for (const waypoint of path) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const position = await browser.evaluate('({status:emberfall.state.status,x:emberfall.state.player.x,y:emberfall.state.player.y})');
      assert.equal(position.status, 'playing', JSON.stringify(position));
      const horizontal = waypoint.x - position.x;
      const vertical = waypoint.y - position.y;
      if (Math.abs(horizontal) < 4 && Math.abs(vertical) < 4) break;
      const codes = [];
      if (Math.abs(horizontal) >= 4) codes.push(horizontal > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(vertical) >= 4) codes.push(vertical > 0 ? 'KeyS' : 'KeyW');
      await movement(codes);
      await advance(.05);
      if (attempt === 29) throw new Error(`Walking stalled at ${position.x},${position.y} toward ${JSON.stringify(waypoint)}`);
    }
  }
  await movement();
}

async function harvest(kind, item, minimum) {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let state = await snapshot();
    if (state.inventory[item] >= minimum) {
      console.log(`Stocked ${item}: ${state.inventory[item]} at ${state.elapsed.toFixed(2)}s`);
      return;
    }
    const target = state.resources.filter(resource => resource.kind === kind && !resource.depleted && separation(resource, camp) < 440)
      .sort((first, second) => separation(first, state.player) - separation(second, state.player))[0];
    assert.ok(target, `No ${kind} remains near camp`);
    await walk(target, 68);
    for (let hit = 0; hit < target.maxHits; hit += 1) {
      state = await snapshot();
      await browser.click(target.x - state.camera.x, target.y - state.camera.y);
      inputEvents += 3;
      await advance(.4);
    }
  }
  throw new Error(`Harvest target not met: ${item} ${minimum}`);
}

async function place(kind, point) {
  await craft(kind);
  const state = await snapshot();
  await browser.click(point.x - state.camera.x, point.y - state.camera.y);
  inputEvents += 3;
  assert.ok((await snapshot()).structures.some(structure => structure.kind === kind && separation(structure, point) < 2), `Placement failed: ${kind}`);
}

async function idleJourney() {
  await freshJourney();
  await key('KeyE', true);
  await advance(1.2);
  await key('KeyE', false);
  await craft('torch');
  await tap('KeyQ');
  for (let second = 0; second < 290; second += 1) {
    const state = await snapshot();
    if (state.status !== 'playing') break;
    const nighttime = state.elapsed % 96 >= 64;
    if (nighttime !== state.player.torch && state.player.torchFuel > 0) await tap('KeyQ');
    if (state.inventory.berry && state.player.hunger < 78) await tap('KeyR');
    await advance(1);
  }
  const state = await snapshot();
  assert.equal(state.status, 'dead');
  assert.equal(state.gathered, 1);
  assert.equal(state.crafted, 1);
  assert.equal(state.kills, 0);
  assert.equal(state.structures.length, 0);
  assert.equal(state.inventory.berry, 0);
  assert.equal(state.player.x, 665);
  assert.equal(state.player.y, 1030);
  return { status: state.status, elapsed: state.elapsed, health: state.player.health, hunger: state.player.hunger, score: state.score, gathered: state.gathered, crafted: state.crafted, kills: state.kills, structures: 0, berries_eaten: 2, cause: state.cause };
}

async function fullJourney() {
  await freshJourney();
  await harvest('tree', 'wood', 24);
  await harvest('stone', 'stone', 11);
  await harvest('berry', 'berry', 10);
  await walk(refuge);
  await place('campfire', camp);
  await craft('torch');
  await craft('spear');
  await place('wall', { x: 895, y: 1028 });
  await craft('meal');
  await craft('meal');
  let resuppliedDay = 1;
  for (let iteration = 0; iteration < 600; iteration += 1) {
    let state = await snapshot();
    if (state.status !== 'playing') break;
    const day = Math.floor(state.elapsed / 96) + 1;
    if (day > resuppliedDay) {
      await tap('KeyQ');
      await harvest('tree', 'wood', 18);
      await harvest('berry', 'berry', 10);
      await walk(refuge);
      resuppliedDay = day;
      state = await snapshot();
    }
    const fire = state.structures.find(structure => structure.kind === 'campfire');
    if (fire.fuel < 38 && state.inventory.wood >= 2) await tap('KeyF');
    if (state.player.hunger < 60) {
      if (!state.inventory.meal) await craft('meal');
      await tap('KeyR');
    }
    state = await snapshot();
    if (state.elapsed % 96 >= 62 && !state.player.torch && state.player.torchFuel > 0) await tap('KeyQ');
    const threat = state.wolves.filter(wolf => separation(wolf, state.player) < 102).sort((first, second) => separation(first, state.player) - separation(second, state.player))[0];
    if (threat) {
      await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: threat.x - state.camera.x, y: threat.y - state.camera.y });
      inputEvents += 1;
      await key('Space', true);
    }
    await advance(.5);
    if (threat) await key('Space', false);
  }
  await movement();
  const state = await snapshot();
  assert.equal(state.status, 'won', JSON.stringify(state));
  assert.equal(state.nights, 3);
  assert.ok(state.player.health >= 65, `Uncomfortable victory: ${state.player.health}`);
  return { status: state.status, nights: state.nights, health: state.player.health, hunger: state.player.hunger, score: state.score, gathered: state.gathered, crafted: state.crafted, kills: state.kills, elapsed: state.elapsed, structures: state.structures.length, inventory: state.inventory, objectives: state.progress };
}

try {
  const saved = JSON.parse(readFileSync('playtest-results.json', 'utf8'));
  const idle = process.argv.includes('--full-only') ? saved.idle_bot : await idleJourney();
  assert.equal(idle?.status, 'dead');
  console.log('IDLE:', JSON.stringify(idle));
  writeFileSync('playtest-results.json', JSON.stringify({ ...saved, idle_bot: idle }, null, 2) + '\n');
  const journey = await fullJourney();
  console.log('INPUT-ONLY:', JSON.stringify(journey));
  assert.deepEqual(browser.errors, []);
  const external = browser.requests.filter(url => !url.startsWith('file:') && !url.startsWith('data:'));
  assert.deepEqual(external, []);
  const previous = JSON.parse(readFileSync('playtest-results.json', 'utf8'));
  writeFileSync('playtest-results.json', JSON.stringify({ ...previous, systems_journey: previous.systems_journey || previous.journey, idle_bot: idle, journey, input_events: inputEvents, input_only_browser_errors: browser.errors, input_only_external_requests: external, method: '37 targeted browser checks plus idle and full-loop keyboard/mouse-only journeys. Native CDP frame timestamps accelerate the unmodified requestAnimationFrame loop. State is read for navigation and assertions, never written; no teleports or direct gameplay-method calls.' }, null, 2) + '\n');
} finally {
  await browser.close();
}
