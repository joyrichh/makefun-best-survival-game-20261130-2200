import { craftRecipe, placeStructure } from './crafting.js';
import { gatherResource } from './player.js';
import { createEmberWolf } from './wolves.js';

export function stageSurvivalScene(state, name, feedback) {
  if (!['day', 'night', 'crafting', 'threat'].includes(name)) throw new Error(`Unknown scene: ${name}`);
  state.status = 'playing';
  state.inventory = { wood: 54, stone: 36, fiber: 18, berry: 9, meal: 2, hide: 2 };
  state.player.x = 761;
  state.player.y = 1085;
  for (const [kind, horizontal, vertical] of [['campfire', 823, 1068], ['wall', 895, 1028], ['wall', 981, 1028]]) {
    state.player.x = horizontal - 62;
    state.player.y = vertical + 52;
    state.world.resources = state.world.resources.filter(resource => Math.hypot(resource.x - horizontal, resource.y - vertical) > 60);
    craftRecipe(state, kind, feedback);
    if (!placeStructure(state, horizontal, vertical, feedback)) throw new Error(`Could not stage ${kind}`);
  }
  craftRecipe(state, 'torch', feedback);
  craftRecipe(state, 'spear', feedback);
  state.player.x = 665;
  state.player.y = 1030;
  state.player.direction = -.5;
  state.player.health = 94;
  state.player.hunger = 76;
  state.player.stamina = 86;
  state.player.torch = false;
  state.gathered = 3;
  state.notifications = [];
  state.particles = [];
  state.elapsed = 24;
  state.captureTime = 7.8;
  state.wolves = [createEmberWolf(1055, 1167, 1)];
  state.wolves[0].direction = -2.8;
  state.world.resources = state.world.resources.filter(resource => Math.hypot(resource.x - 1055, resource.y - 1167) > 53);
  if (name === 'day') {
    const tree = state.world.resources.find(resource => resource.kind === 'tree' && resource.x === 689);
    tree.hits = 1;
    gatherResource(state, feedback, tree);
    state.player.swing = .75;
    state.floating[0].y -= 42;
    feedback.notify('Gather → craft → survive the night.');
    state.inventory.wood = 18;
    state.inventory.stone = 11;
    state.inventory.fiber = 7;
    state.inventory.hide = 0;
  } else {
    state.player.x = 767;
    state.player.y = 1108;
    state.player.torch = true;
    state.player.warm = true;
    state.player.direction = -.45;
    state.player.health = 82;
    state.player.hunger = 63;
    state.elapsed = 76;
    state.player.torchFuel = 56;
    state.world.structures[0].fuel = 46;
    state.inventory = { wood: 12, stone: 7, fiber: 6, berry: 5, meal: 2, hide: 1 };
    state.wolves = [createEmberWolf(1001, 1110, 0), createEmberWolf(891, 1215, 1), createEmberWolf(603, 1169, 2), createEmberWolf(1022, 969, 3)];
    for (const wolf of state.wolves) {
      wolf.direction = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
      wolf.fleeing = Math.hypot(wolf.x - 823, wolf.y - 1068) < 180;
      wolf.charging = !wolf.fleeing;
    }
    feedback.notify('Night 01 · The pack gathers beyond the firelight.', 'warning');
  }
  if (name === 'crafting') {
    state.elapsed = 147;
    state.nightsSurvived = 1;
    state.player.torch = false;
    state.player.health = 88;
    state.player.hunger = 71;
    state.inventory = { wood: 22, stone: 14, fiber: 9, berry: 6, meal: 1, hide: 2 };
    state.craftingOpen = true;
    state.notifications = [];
    state.wolves = [createEmberWolf(1078, 1192, 0)];
  }
  if (name === 'threat') {
    state.elapsed = 155;
    state.nightsSurvived = 1;
    state.player.x = 1553;
    state.player.y = 523;
    state.player.cloak = true;
    for (const structure of state.world.structures) {
      structure.x += 650;
      structure.y -= 610;
      if (structure.kind === 'wall') structure.y += 70;
    }
    state.player.direction = .15;
    state.player.health = 34;
    state.player.hunger = 29;
    state.player.stamina = 42;
    state.player.swing = .65;
    state.player.hurt = .28;
    state.player.torch = false;
    state.player.warm = true;
    state.player.torchFuel = 12;
    state.world.structures[0].fuel = 12;
    state.world.structures[2].health = 62;
    state.world.structures[2].hit = .4;
    state.inventory = { wood: 3, stone: 2, fiber: 3, berry: 1, meal: 1, hide: 2 };
    state.wolves = [createEmberWolf(1629, 530, 1), createEmberWolf(1719, 437, 2), createEmberWolf(1458, 612, 3)];
    state.wolves[0].health = 25;
    state.wolves[0].hit = .3;
    for (const wolf of state.wolves) {
      wolf.direction = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
      wolf.charging = true;
    }
    state.notifications = [];
    feedback.notify('Volcano slope · Hold the line. Mind the hot ground.', 'warning');
    feedback.burst(1623, 512, '#e8b376', 14);
    feedback.float(1629, 465, '−29', '#ffd39c');
  }
  state.capture = true;
  state.nightSpawned = true;
}
