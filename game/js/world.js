import { distance, hashPoint, seededRandom } from './math.js';

export const WORLD_WIDTH = 2304;
export const WORLD_HEIGHT = 1760;
export const CAMP = { x: 770, y: 1020 };
export const WALL_FOOTPRINT = Object.freeze({ width: 86, depth: 34 });
export const PLAYER_MIN_Y = 146;

export function wallContains(wall, horizontal, vertical, radius = 0) {
  return Math.abs(wall.x - horizontal) < WALL_FOOTPRINT.width / 2 + radius && Math.abs(wall.y - vertical) < WALL_FOOTPRINT.depth / 2 + radius;
}

export function islandContour(horizontal, vertical) {
  const radial = Math.hypot((horizontal - 1130) / 1050, (vertical - 740) / 800);
  return radial + Math.sin(vertical * .008 + horizontal * .003) * .018 + Math.sin(horizontal * .022) * .008;
}

export function terrainAt(horizontal, vertical) {
  const contour = islandContour(horizontal, vertical);
  if (contour > 1.035) return 'water';
  if (contour > .965) return 'sand';
  if (Math.hypot(horizontal - 1620, vertical - 430) < 285) return 'basalt';
  return 'grass';
}

export function isWalkable(horizontal, vertical) {
  return horizontal > 30 && vertical > 40 && horizontal < WORLD_WIDTH - 30 && vertical < WORLD_HEIGHT - 30 && islandContour(horizontal, vertical) < 1.012;
}

export function makeResource(kind, horizontal, vertical, variant = 0) {
  return {
    kind, x: horizontal, y: vertical, variant,
    hits: kind === 'tree' ? 3 : 2,
    maxHits: kind === 'tree' ? 3 : 2,
    depleted: false, regrow: 0, shake: 0,
    radius: kind === 'tree' ? 16 : kind === 'stone' ? 18 : 10,
  };
}

export function createIsland() {
  const random = seededRandom(713204);
  const resources = [];
  const decorations = [];
  for (let count = 0; count < 430; count += 1) {
    const horizontal = 150 + random() * 1920;
    const vertical = 120 + random() * 1450;
    if (terrainAt(horizontal, vertical) !== 'grass') continue;
    if (distance({ x: horizontal, y: vertical }, CAMP) < 215) continue;
    if (resources.some(resource => distance(resource, { x: horizontal, y: vertical }) < 43)) continue;
    const choice = random();
    const kind = choice < .61 ? 'tree' : choice < .79 ? 'stone' : 'berry';
    resources.push(makeResource(kind, horizontal, vertical, Math.floor(random() * 5)));
  }
  resources.push(
    makeResource('tree', 689, 976, 1),
    makeResource('tree', 512, 941, 2),
    makeResource('tree', 553, 845, 0),
    makeResource('tree', 1003, 929, 0),
    makeResource('tree', 1064, 1035, 1),
    makeResource('tree', 969, 805, 3),
    makeResource('tree', 603, 1117, 3),
    makeResource('stone', 768, 1160, 1),
    makeResource('stone', 891, 1176, 2),
    makeResource('stone', 591, 1000, 0),
    makeResource('berry', 921, 1100, 1),
    makeResource('berry', 578, 1060, 2),
    makeResource('berry', 788, 878, 0),
  );
  for (let count = 0; count < 560; count += 1) {
    const horizontal = random() * WORLD_WIDTH;
    const vertical = random() * WORLD_HEIGHT;
    if (terrainAt(horizontal, vertical) === 'water') continue;
    decorations.push({ x: horizontal, y: vertical, kind: random() < .72 ? 'grass' : 'flower', variant: random() });
  }
  return { resources, decorations, structures: [], vents: [{ x: 1620, y: 610, warmthRadius: 98, burnRadius: 26 }], wreck: { x: 814, y: 943 }, seed: 713204 };
}

export function updateIsland(world, elapsed) {
  for (const resource of world.resources) {
    resource.shake = Math.max(0, resource.shake - elapsed * 5);
    if (resource.depleted) {
      resource.regrow -= elapsed;
      if (resource.regrow <= 0 && resource.kind === 'berry') {
        resource.depleted = false;
        resource.hits = resource.maxHits;
      }
    }
  }
  for (const structure of world.structures) {
    if (structure.kind === 'campfire') structure.fuel = Math.max(0, structure.fuel - elapsed);
    structure.hit = Math.max(0, (structure.hit || 0) - elapsed * 3);
  }
  world.structures = world.structures.filter(structure => structure.health > 0);
}

export function nearestResource(state, reach = 85) {
  let nearest = null;
  let closest = reach;
  for (const resource of state.world.resources) {
    if (resource.depleted) continue;
    const separation = distance(state.player, resource);
    if (separation < closest) {
      closest = separation;
      nearest = resource;
    }
  }
  return nearest;
}

export function nearestFire(state, reach = 145, litOnly = false) {
  let nearest = null;
  let closest = reach;
  for (const structure of state.world.structures) {
    if (structure.kind !== 'campfire' || (litOnly && structure.fuel <= 0)) continue;
    const separation = distance(structure, state.player);
    if (separation < closest) {
      closest = separation;
      nearest = structure;
    }
  }
  return nearest;
}

export function blockedAt(state, horizontal, vertical) {
  if (vertical < PLAYER_MIN_Y || !isWalkable(horizontal, vertical)) return true;
  const point = { x: horizontal, y: vertical };
  if (state.world.resources.some(resource => !resource.depleted && resource.kind !== 'berry' && distance(resource, point) < resource.radius + 8)) return true;
  return state.world.structures.some(structure => structure.kind === 'wall' && wallContains(structure, horizontal, vertical, 8));
}

export function groundVariant(horizontal, vertical) {
  return Math.floor(hashPoint(horizontal, vertical) * 5);
}
