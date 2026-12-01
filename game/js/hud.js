import { icon } from './icons.js';
import { RECIPES, recipeUnavailable } from './crafting.js';
import { timeOfDay } from './day-night.js';
import { nearestFire } from './world.js';
import { distance } from './math.js';

const itemNames = { wood: 'WOOD', stone: 'STONE', fiber: 'FIBER', berry: 'BERRIES', meal: 'MEALS', hide: 'WOLFHIDE' };

function clockTime(seconds) {
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
}

export function createSurvivalHud() {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, document.getElementById(id));
    return elements.get(id);
  };
  let lastInventory = '';
  let lastRecipes = '';
  let lastToasts = '';
  let lastEnding = '';
  for (const holder of document.querySelectorAll('[data-icon]')) holder.innerHTML = icon(holder.dataset.icon);

  function updateInventory(state) {
    const signature = JSON.stringify(state.inventory);
    if (signature === lastInventory) return;
    lastInventory = signature;
    element('inventory-grid').innerHTML = Object.entries(itemNames).map(([item, label]) => `<div class="inventory-slot${state.inventory[item] ? '' : ' empty'}" title="${label}: ${state.inventory[item]}">${icon(item)}<span class="count">${state.inventory[item]}</span><span class="slot-label">${label}</span></div>`).join('');
    element('pack-count').textContent = `${Object.values(state.inventory).reduce((total, quantity) => total + quantity, 0)} ITEMS`;
  }

  function updateRecipes(state) {
    if (!state.craftingOpen) return;
    const signature = JSON.stringify([state.inventory, state.player.spear, state.player.cloak, state.player.torchFuel > 65, state.equipment.torch, Boolean(nearestFire(state, 125, true)?.fuel)]);
    if (signature === lastRecipes) return;
    lastRecipes = signature;
    element('recipe-grid').innerHTML = RECIPES.map(recipe => {
      const unavailable = recipeUnavailable(state, recipe);
      const cost = Object.entries(recipe.cost).map(([item, quantity]) => `<span class="${state.inventory[item] < quantity ? 'missing' : ''}">${quantity} ${itemNames[item].toLowerCase()}</span>`).join(' + ');
      return `<article class="recipe"><div class="recipe-header">${icon(recipe.icon)}<div><h3>${recipe.name}</h3><span class="recipe-tag">${recipe.tag}</span></div></div><p>${recipe.description}</p><div class="recipe-cost">${cost}</div><button data-recipe="${recipe.id}"${unavailable ? ' disabled' : ''}>${unavailable || (recipe.build ? 'CRAFT & PLACE' : 'CRAFT')}</button></article>`;
    }).join('');
  }

  function update(state) {
    const time = timeOfDay(state);
    const player = state.player;
    const night = time.phase === 'night' || time.phase === 'dawn';
    element('health-value').innerHTML = `${Math.ceil(player.health)} <small>/ 100</small>`;
    element('hunger-value').innerHTML = `${Math.ceil(player.hunger)} <small>/ 100</small>`;
    element('health-meter').style.width = `${player.health}%`;
    element('hunger-meter').style.width = `${player.hunger}%`;
    element('stamina-meter').style.width = `${player.stamina}%`;
    element('phase-icon').textContent = night ? '☾' : time.phase === 'dusk' ? '◒' : '☀';
    element('phase-name').textContent = `${time.phase.toUpperCase()} ${String(time.day).padStart(2, '0')}`;
    element('phase-countdown').textContent = `${time.phase === 'dawn' ? 'Day' : night ? 'Dawn' : time.phase === 'dusk' ? 'Night' : 'Dusk'} in ${clockTime(time.untilChange)}`;
    element('cycle-progress').style.width = `${time.cycle / 96 * 100}%`;
    element('weather').innerHTML = time.ash ? `ASH RAIN <small>${night ? '4° · LOW VISIBILITY' : '12° · LOW VISIBILITY'}</small>` : `${night ? 'COLD & CLEAR' : 'CLEAR SKIES'} <small>${night ? '6°' : '18°'} · ${night ? 'NORTH WIND' : 'LIGHT BREEZE'}</small>`;
    element('weapon-name').textContent = player.spear ? 'SPEAR' : 'STRIKE';
    element('torch-label').textContent = state.equipment.torch ? (player.torch ? 'TORCH LIT' : 'TORCH OFF') : 'NO TORCH';
    element('tool-torch').classList.toggle('active', player.torch);
    element('tool-build').classList.toggle('active', Boolean(state.blueprint || state.craftingOpen));
    element('torch-fuel').textContent = state.equipment.torch ? `TORCH ${clockTime(player.torchFuel)} ${player.torch ? '• BURNING' : '• SAVING FUEL'}` : 'NO LIGHT EQUIPPED';
    element('build-hint').hidden = !state.blueprint;
    element('crafting-modal').hidden = !state.craftingOpen;
    element('intro').hidden = state.status !== 'intro';
    element('pause-screen').hidden = !state.paused || state.status !== 'playing';
    element('end-screen').hidden = state.status !== 'won' && state.status !== 'dead';
    element('pause-button').textContent = state.paused ? '▷' : 'Ⅱ';
    element('game-shell').classList.toggle('danger', night || player.health < 40);
    const conditions = night ? (player.warm ? 'Safe by the fire. Watch the fuel. Watch the tree line.' : 'Cold drains health. Torchlight is not warmth; find a lit fire.') : time.phase === 'dusk' ? 'Dusk is falling. The pack will be here soon.' : 'The daylight is yours. Make it count.';
    element('condition-text').textContent = player.health < 40 ? 'WOUNDED · Eat. Find fire. Do not let them surround you.' : conditions;
    if (player.ventWarm) element('condition-text').textContent = player.ventBurn ? 'BURNING · Leave the glowing vent core! 9 health lost per second.' : 'GEOTHERMAL WARMTH · No fuel needed. The glowing core burns.';
    const volcanic = distance(player, { x: 1620, y: 430 }) < 430;
    element('region-label').innerHTML = `<span class="tiny-diamond">◆</span> ${volcanic ? 'EMBER SLOPE' : 'CINDERCOAST'} <span class="region-rule"></span><small>${volcanic ? 'Geothermal vents' : 'Southern shore'}</small>`;
    for (let index = 0; index < 3; index += 1) element(`night-dot-${index}`).classList.toggle('complete', state.nightsSurvived > index);
    const progress = state.progress;
    const objectives = { gather: progress.wood && progress.stone && progress.fiber, fire: progress.fireBuilt && progress.fireFueled, night: progress.torchCrafted && progress.torchNight };
    for (const [objective, complete] of Object.entries(objectives)) {
      element(`objective-${objective}`).classList.toggle('done', complete);
      element(`objective-${objective}`).firstElementChild.textContent = complete ? '✓' : '◇';
    }
    document.querySelector('.journal-number').textContent = `${String(Math.min(3, state.nightsSurvived)).padStart(2, '0')} / 03`;
    const toasts = state.notifications.slice(-3);
    const toastSignature = toasts.map(toast => toast.id).join(',');
    if (lastToasts !== toastSignature) {
      lastToasts = toastSignature;
      element('toast-stack').innerHTML = toasts.map(toast => `<div class="toast${toast.kind === 'warning' ? ' warning' : ''}">${toast.text}</div>`).join('');
    }
    const target = state.target;
    const threat = state.wolves.find(wolf => wolf.health > 0 && distance(wolf, player) < 120);
    if (threat && !state.blueprint && !state.craftingOpen && state.status === 'playing') {
      element('interaction-prompt').innerHTML = `<kbd>SPACE</kbd>${player.spear ? 'THRUST SPEAR' : 'STRIKE'} <span>· AIM AT THE WOLF</span>`;
      element('interaction-prompt').style.left = `${player.x - state.camera.x}px`;
      element('interaction-prompt').style.top = `${player.y - state.camera.y + 24}px`;
    } else if (target && !state.blueprint && !state.craftingOpen && state.status === 'playing') {
      const labels = { tree: 'CHOP TREE', stone: 'MINE STONE', berry: 'PICK BERRIES' };
      element('interaction-prompt').innerHTML = `<kbd>E</kbd>${labels[target.kind]}`;
      element('interaction-prompt').style.left = `${target.x - state.camera.x}px`;
      element('interaction-prompt').style.top = `${target.y - state.camera.y + 33}px`;
    } else element('interaction-prompt').textContent = '';
    if (state.status === 'won' || state.status === 'dead') {
      const signature = `${state.status}:${state.score}:${state.cause}:${state.nightsSurvived}:${state.kills}`;
      if (signature !== lastEnding) {
        lastEnding = signature;
        element('end-eyebrow').textContent = state.status === 'won' ? 'THREE NIGHTS. ONE WAY HOME.' : 'THE ISLAND REMEMBERS';
        element('end-title').textContent = state.status === 'won' ? 'You kept the fire alive.' : 'The embers went out.';
        element('end-description').textContent = state.status === 'won' ? 'A sail on the horizon. Smoke above the trees. The ship found you at dawn. This time, the island does not get to keep you.' : state.cause;
        element('end-stats').innerHTML = `<div><b>${state.nightsSurvived} / 3</b>NIGHTS</div><div><b>${state.kills}</b>WOLVES</div><div><b>${state.score}</b>SCORE</div>`;
      }
    }
    updateInventory(state);
    updateRecipes(state);
  }

  return { update };
}
