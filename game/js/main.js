import { createSurvivalAudio } from './audio.js';
import { craftRecipe, placeStructure } from './crafting.js';
import { advanceDayNight, timeOfDay } from './day-night.js';
import { createSurvivalHud } from './hud.js';
import { createIslandInput } from './input.js';
import { distance, seededRandom } from './math.js';
import { createCastaway, eatFood, fuelLight, gatherResource, moveCastaway, toggleTorch, updateNeeds } from './player.js';
import { createIslandRenderer } from './render.js';
import { createEmberWolf, strikeWithSpear, updateWolves } from './wolves.js';
import { createIsland, nearestResource, updateIsland } from './world.js';
import { stageSurvivalScene } from './staging.js';

const canvas = document.getElementById('island');
const renderer = createIslandRenderer(canvas);
const hud = createSurvivalHud();
const audio = createSurvivalAudio();
let notificationId = 0;

function createJourney() {
  return {
    status: 'intro', paused: false, craftingOpen: false, blueprint: null,
    elapsed: 0, animation: 0, player: createCastaway(), world: createIsland(),
    inventory: { wood: 3, stone: 2, fiber: 1, berry: 2, meal: 0, hide: 0 },
    equipment: { torch: false }, wolves: [createEmberWolf(1090, 1005, 1)],
    target: null, camera: { x: 215, y: 665 }, particles: [], floating: [], notifications: [],
    gathered: 0, crafted: 0, kills: 0, score: 0, nightsSurvived: 0, nightSpawned: false,
    progress: { wood: false, stone: false, fiber: false, fireBuilt: false, fireFueled: false, torchCrafted: false, torchUsedThisNight: false, torchNight: false },
    random: seededRandom(44017), cause: '', capture: false, captureTime: 0,
  };
}

let state = createJourney();
const feedback = {
  notify(text, kind = 'info') {
    state.notifications.push({ id: ++notificationId, text, kind, life: 4.5 });
    if (state.notifications.length > 4) state.notifications.shift();
  },
  float(horizontal, vertical, text, color) {
    state.floating.push({ x: horizontal, y: vertical, text, color, life: 1.8 });
  },
  burst(horizontal, vertical, color, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = state.random() * Math.PI * 2;
      const speed = 12 + state.random() * 45;
      state.particles.push({ x: horizontal, y: vertical, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 25, life: .4 + state.random() * .5, color, size: 2 + Math.floor(state.random() * 2) });
    }
  },
  sound(name) { audio.play(name); },
};

function startJourney() {
  if (state.status === 'intro') {
    state.status = 'playing';
    feedback.notify('Washed ashore. Hold E near trees, stones, or berries.');
  }
  draw();
}

function restartJourney() {
  state = createJourney();
  input.keys.clear();
  input.held = false;
  input.pointer.active = false;
  startJourney();
}

function toggleCrafting() {
  if (state.status !== 'playing' || state.paused) return;
  state.blueprint = null;
  state.craftingOpen = !state.craftingOpen;
  input.held = false;
  draw();
}

function togglePause() {
  if (state.status !== 'playing') return;
  state.craftingOpen = false;
  state.paused = !state.paused;
  input.keys.clear();
  input.held = false;
  draw();
}

function actionAllowed() {
  return state.status === 'playing' && !state.paused && !state.craftingOpen;
}

function interactWithWorld() {
  if (!actionAllowed()) return;
  if (state.blueprint) {
    placeStructure(state, input.pointer.x, input.pointer.y, feedback);
    input.held = false;
    draw();
    return;
  }
  const clickedWolf = state.wolves.find(wolf => distance(wolf, input.pointer) < 48 && distance(wolf, state.player) < 120);
  if (clickedWolf) {
    state.player.direction = Math.atan2(clickedWolf.y - state.player.y, clickedWolf.x - state.player.x);
    strikeWithSpear(state, feedback);
  } else {
    const clickedResource = state.world.resources.find(resource => !resource.depleted && distance(resource, input.pointer) < 60 && distance(resource, state.player) < 94);
    if (clickedResource) gatherResource(state, feedback, clickedResource);
    else strikeWithSpear(state, feedback);
  }
}

function handleKey(code) {
  if (code === 'Enter' && state.status === 'intro') return startJourney();
  if (code === 'Escape') {
    if (state.blueprint) state.blueprint = null;
    else if (state.craftingOpen) state.craftingOpen = false;
    else togglePause();
    return draw();
  }
  if (code === 'KeyP') return togglePause();
  if (code === 'KeyC' || code === 'Tab') return toggleCrafting();
  if (!actionAllowed()) return;
  if (code === 'KeyE') gatherResource(state, feedback);
  if (code === 'KeyR') eatFood(state, feedback);
  if (code === 'KeyF') fuelLight(state, feedback);
  if (code === 'KeyQ') toggleTorch(state, feedback);
  if (code === 'Space') strikeWithSpear(state, feedback);
  draw();
}

const input = createIslandInput(canvas, {
  key: handleKey,
  click: interactWithWorld,
  point(current) {
    renderer.projectPointer(state, current);
  },
  blur() {
    if (state.status === 'playing' && !state.capture) {
      state.paused = true;
      draw();
    }
  },
});

function simulate(elapsed) {
  if (!actionAllowed() || state.capture) return;
  const interval = timeOfDay(state);
  if (elapsed > interval.untilChange) {
    simulate(interval.untilChange);
    simulate(elapsed - interval.untilChange);
    return;
  }
  state.animation += elapsed;
  const time = advanceDayNight(state, elapsed, feedback.notify);
  moveCastaway(state, input, elapsed);
  renderer.projectPointer(state, input);
  state.target = nearestResource(state);
  if (input.keys.has('KeyE')) gatherResource(state, feedback);
  if (input.held && !state.blueprint) {
    const target = state.world.resources.find(resource => !resource.depleted && distance(resource, input.pointer) < 60 && distance(resource, state.player) < 94);
    if (target) gatherResource(state, feedback, target);
    else if (state.wolves.some(wolf => distance(wolf, state.player) < 115)) strikeWithSpear(state, feedback);
  }
  if (input.keys.has('Space')) strikeWithSpear(state, feedback);
  updateIsland(state.world, elapsed);
  updateNeeds(state, interval, elapsed, feedback);
  if (state.status === 'playing') updateWolves(state, time, elapsed, feedback);
  if (state.status === 'playing' && state.nightsSurvived >= 3) {
    state.status = 'won';
    state.score += Math.round(state.player.health * 5);
  }
  for (const particle of state.particles) {
    particle.x += particle.vx * elapsed;
    particle.y += particle.vy * elapsed;
    particle.vy += elapsed * 60;
    particle.life -= elapsed;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);
  for (const floating of state.floating) {
    floating.y -= elapsed * 22;
    floating.life -= elapsed;
  }
  state.floating = state.floating.filter(floating => floating.life > 0);
  for (const notification of state.notifications) notification.life -= elapsed;
  state.notifications = state.notifications.filter(notification => notification.life > 0);
}

function draw() {
  state.target = nearestResource(state);
  renderer.render(state, input);
  hud.update(state);
}

function resize() {
  const scale = Math.min(window.innerWidth / 1200, window.innerHeight / 750);
  document.getElementById('game-shell').style.transform = `scale(${scale})`;
}

document.getElementById('start-button').addEventListener('click', startJourney);
document.getElementById('restart-button').addEventListener('click', restartJourney);
document.getElementById('restart-paused').addEventListener('click', restartJourney);
document.getElementById('resume-button').addEventListener('click', togglePause);
document.getElementById('pause-button').addEventListener('click', togglePause);
document.getElementById('open-crafting').addEventListener('click', toggleCrafting);
document.getElementById('close-crafting').addEventListener('click', toggleCrafting);
document.getElementById('tool-build').addEventListener('click', toggleCrafting);
document.getElementById('tool-gather').addEventListener('click', () => { if (actionAllowed()) gatherResource(state, feedback); draw(); });
document.getElementById('tool-attack').addEventListener('click', () => { if (actionAllowed()) strikeWithSpear(state, feedback); draw(); });
document.getElementById('tool-eat').addEventListener('click', () => { if (actionAllowed()) eatFood(state, feedback); draw(); });
document.getElementById('tool-fuel').addEventListener('click', () => { if (actionAllowed()) fuelLight(state, feedback); draw(); });
document.getElementById('tool-torch').addEventListener('click', () => { if (actionAllowed()) toggleTorch(state, feedback); draw(); });
document.getElementById('sound-button').addEventListener('click', event => { event.currentTarget.classList.toggle('active', audio.toggle()); });
document.getElementById('recipe-grid').addEventListener('click', event => {
  const button = event.target.closest('[data-recipe]');
  if (button && !button.disabled) {
    craftRecipe(state, button.dataset.recipe, feedback);
    input.held = false;
    draw();
  }
});
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.status === 'playing' && !state.capture) {
    state.paused = true;
    input.keys.clear();
    input.held = false;
  }
});

let previousFrame = performance.now();
function frame(now) {
  const elapsed = Math.min(.05, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  simulate(elapsed);
  draw();
  requestAnimationFrame(frame);
}

window.emberfall = {
  get state() { return state; },
  start: startJourney,
  restart: restartJourney,
  step(seconds) {
    const ticks = Math.ceil(seconds * 60);
    for (let index = 0; index < ticks; index += 1) simulate(Math.min(1 / 60, seconds - index / 60));
    draw();
  },
  craft(id) { const result = craftRecipe(state, id, feedback); draw(); return result; },
  place(horizontal, vertical) { const result = placeStructure(state, horizontal, vertical, feedback); draw(); return result; },
  gather() { const result = gatherResource(state, feedback); draw(); return result; },
  eat() { const result = eatFood(state, feedback); draw(); return result; },
  fuel() { const result = fuelLight(state, feedback); draw(); return result; },
  attack() { const result = strikeWithSpear(state, feedback); draw(); return result; },
  stage(name) {
    if (!new URLSearchParams(location.search).has('capture')) throw new Error('Screenshot staging requires ?capture=1.');
    state = createJourney();
    input.keys.clear();
    input.held = false;
    input.pointer.active = false;
    stageSurvivalScene(state, name, feedback);
    draw();
    return { name, phase: timeOfDay(state).phase, structures: state.world.structures.length };
  },
};

resize();
draw();
requestAnimationFrame(frame);
