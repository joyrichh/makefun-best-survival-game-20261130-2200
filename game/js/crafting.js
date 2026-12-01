import { distance } from './math.js';
import { isWalkable, nearestFire, wallContains, WALL_FOOTPRINT } from './world.js';

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', icon: 'fire', tag: 'WARMTH / SAFETY', description: 'A warm refuge. Burns wood. Holds the pack at bay.', cost: { wood: 6, stone: 4 }, build: true },
  { id: 'torch', name: 'Ember torch', icon: 'torch', tag: 'LIGHT / DETERRENCE', description: 'Light, not warmth. Later wolf packs will brave a torch.', cost: { wood: 2, fiber: 2 } },
  { id: 'wall', name: 'Spike wall', icon: 'wall', tag: 'DEFENSE / BARRICADE', description: 'Stops a charge. Deals damage to hungry attackers.', cost: { wood: 4, stone: 2 }, build: true },
  { id: 'spear', name: 'Stone spear', icon: 'spear', tag: 'REACH / PROTECTION', description: 'Keep teeth at a distance. Aim and strike with SPACE.', cost: { wood: 3, stone: 3, fiber: 1 } },
  { id: 'meal', name: 'Roasted berries', icon: 'meal', tag: 'FOOD / RECOVERY', description: '+42 hunger, +18 health. Requires a nearby lit fire.', cost: { berry: 2, wood: 1 }, fire: true },
  { id: 'cloak', name: 'Ash-woven cloak', icon: 'hide', tag: 'SHELTER / INSULATION', description: 'Turn the hunt around. Wolfhide protects from cold.', cost: { hide: 2, fiber: 4 } },
];

export function recipeUnavailable(state, recipe) {
  if (recipe.id === 'spear' && state.player.spear) return 'EQUIPPED';
  if (recipe.id === 'cloak' && state.player.cloak) return 'EQUIPPED';
  if (recipe.id === 'torch' && state.equipment.torch && state.player.torchFuel > 65) return 'EQUIPPED';
  if (Object.entries(recipe.cost).some(([item, quantity]) => state.inventory[item] < quantity)) return 'NEED MATERIALS';
  if (recipe.fire) {
    const fire = nearestFire(state, 125, true);
    if (!fire || fire.fuel <= 0) return 'NEED LIT FIRE';
  }
  return null;
}

export function craftRecipe(state, id, feedback) {
  const recipe = RECIPES.find(candidate => candidate.id === id);
  if (!recipe || state.status !== 'playing') return false;
  const reason = recipeUnavailable(state, recipe);
  if (reason) {
    feedback.notify(reason === 'NEED LIT FIRE' ? 'Come closer to a burning campfire to cook.' : `${recipe.name}: ${reason.toLowerCase()}.`, 'warning');
    return false;
  }
  if (recipe.build) {
    state.blueprint = id;
    state.craftingOpen = false;
    feedback.notify(`Place your ${recipe.name.toLowerCase()} nearby. Click to build; Esc cancels. Materials spent on placement.`);
    return true;
  }
  for (const [item, quantity] of Object.entries(recipe.cost)) state.inventory[item] -= quantity;
  if (id === 'torch') {
    state.equipment.torch = true;
    state.progress.torchCrafted = true;
    state.player.torchFuel = 90;
    state.player.torch = true;
  }
  if (id === 'spear') state.player.spear = true;
  if (id === 'cloak') state.player.cloak = true;
  if (id === 'meal') state.inventory.meal += 1;
  state.crafted += 1;
  state.score += 25;
  feedback.sound('craft');
  feedback.notify(`${recipe.name} crafted. ${id === 'meal' ? 'Press R to eat.' : 'A little more prepared.'}`);
  return true;
}

export function canPlaceStructure(state, horizontal, vertical) {
  const point = { x: horizontal, y: vertical };
  if (!isWalkable(horizontal, vertical) || distance(state.player, point) > 185 || distance(state.player, point) < 28) return false;
  if (state.blueprint === 'wall') {
    if (wallContains(point, state.player.x, state.player.y, 8)) return false;
    for (const offset of [-1, 1]) {
      if (!isWalkable(horizontal + offset * WALL_FOOTPRINT.width / 2, vertical - WALL_FOOTPRINT.depth / 2) || !isWalkable(horizontal + offset * WALL_FOOTPRINT.width / 2, vertical + WALL_FOOTPRINT.depth / 2)) return false;
    }
  }
  if (state.world.structures.some(structure => distance(structure, point) < 49 ||
    (state.blueprint === 'wall' && structure.kind === 'wall' &&
      Math.abs(structure.x - horizontal) < WALL_FOOTPRINT.width && Math.abs(structure.y - vertical) < WALL_FOOTPRINT.depth))) return false;
  if (state.world.resources.some(resource => !resource.depleted && distance(resource, point) < 38)) return false;
  return distance(state.world.wreck, point) > 52;
}

export function placeStructure(state, horizontal, vertical, feedback) {
  if (!state.blueprint) return false;
  const recipe = RECIPES.find(candidate => candidate.id === state.blueprint);
  if (!canPlaceStructure(state, horizontal, vertical)) {
    feedback.notify('Find clear ground within reach, away from trees and other structures.', 'warning');
    return false;
  }
  if (Object.entries(recipe.cost).some(([item, quantity]) => state.inventory[item] < quantity)) {
    feedback.notify('Not enough materials. Blueprint cancelled.', 'warning');
    state.blueprint = null;
    return false;
  }
  for (const [item, quantity] of Object.entries(recipe.cost)) state.inventory[item] -= quantity;
  state.world.structures.push({ kind: recipe.id, x: horizontal, y: vertical, health: recipe.id === 'wall' ? 140 : 100, fuel: 72, hit: 0 });
  if (recipe.id === 'campfire') state.progress.fireBuilt = true;
  state.blueprint = null;
  state.crafted += 1;
  state.score += 35;
  feedback.burst(horizontal, vertical, '#d8c48e', 12);
  feedback.sound('craft');
  feedback.notify(recipe.id === 'campfire' ? 'Campfire built. F adds wood. Cook meals nearby with C.' : 'Spike wall built. Let the pack come.');
  return true;
}
