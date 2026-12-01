import { clamp, distance, moveTowards } from './math.js';
import { isWalkable, wallContains } from './world.js';

export function createEmberWolf(horizontal, vertical, variant = 0) {
  return { x: horizontal, y: vertical, health: 54, maxHealth: 54, direction: 0, biteCooldown: 0, hit: 0, fear: 0, walkTime: variant * 2, variant, fleeing: false, charging: false };
}

export function spawnNightPack(state) {
  const count = Math.min(7, 3 + Math.floor(state.elapsed / 96));
  for (let index = 0; index < count; index += 1) {
    let position = null;
    for (let attempt = 0; attempt < 96; attempt += 1) {
      const angle = index * Math.PI * 2 / count + state.elapsed * .01 + attempt * 2.39996;
      const radius = 390 - Math.floor(attempt / 24) * 60;
      const horizontal = state.player.x + Math.cos(angle) * radius;
      const vertical = state.player.y + Math.sin(angle) * radius * .8;
      if (isWalkable(horizontal, vertical)) {
        position = { x: horizontal, y: vertical };
        break;
      }
    }
    if (position) state.wolves.push(createEmberWolf(position.x, position.y, index));
  }
  state.nightSpawned = true;
}

export function lightRepelsWolf(state, wolf) {
  let strength = 0;
  if (state.player.torch && state.player.torchFuel > 0) {
    const courage = state.elapsed >= 96 ? .12 : 1;
    strength = Math.max(0, 1 - distance(wolf, state.player) / 145) * courage;
  }
  for (const structure of state.world.structures) {
    if (structure.kind !== 'campfire' || structure.fuel <= 0) continue;
    strength = Math.max(strength, Math.max(0, 1 - distance(wolf, structure) / 195));
  }
  return strength;
}

export function updateWolves(state, time, elapsed, feedback) {
  if (time.phase === 'night' && !state.nightSpawned) spawnNightPack(state);
  const player = state.player;
  for (const wolf of state.wolves) {
    if (wolf.health <= 0) continue;
    wolf.biteCooldown = Math.max(0, wolf.biteCooldown - elapsed);
    wolf.hit = Math.max(0, wolf.hit - elapsed * 3);
    wolf.walkTime += elapsed * 11;
    const separation = distance(wolf, player);
    const fear = lightRepelsWolf(state, wolf);
    wolf.fear = fear;
    wolf.fleeing = fear > .16 && wolf.health > 20;
    wolf.charging = !wolf.fleeing && separation < 170 && time.phase === 'night';
    const direction = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    wolf.direction = direction;
    const nocturnal = time.phase === 'night' || (time.phase === 'dusk' && separation < 190);
    let target = player;
    let speed = wolf.charging ? 103 : 65;
    if (wolf.fleeing || (!nocturnal && separation < 340)) {
      target = { x: wolf.x - Math.cos(direction) * 100, y: wolf.y - Math.sin(direction) * 100 };
      speed = wolf.fleeing ? 77 : 48;
      wolf.direction += Math.PI;
    } else if (!nocturnal) {
      target = { x: wolf.x + Math.cos(state.elapsed * .4 + wolf.variant) * 30, y: wolf.y + Math.sin(state.elapsed * .3 + wolf.variant) * 30 };
      speed = 12;
    }
    const next = { x: wolf.x, y: wolf.y };
    moveTowards(next, target, speed * elapsed);
    const obstacle = state.world.structures.find(structure => structure.kind === 'wall' && structure.health > 0 && wallContains(structure, next.x, next.y, 12));
    if (obstacle) {
      if (nocturnal && !wolf.fleeing && wolf.biteCooldown <= 0) {
        obstacle.health -= 17;
        obstacle.hit = 1;
        wolf.health -= 18;
        wolf.hit = 1;
        wolf.biteCooldown = 1.05;
        feedback.burst(wolf.x, wolf.y - 10, '#e1ab6a', 7);
      }
    } else {
      if (isWalkable(next.x, next.y)) Object.assign(wolf, next);
    }
    if (nocturnal && !wolf.fleeing && distance(wolf, player) < 29 && wolf.biteCooldown <= 0) {
      player.health = clamp(player.health - 14, 0, 100);
      player.hurt = 1;
      wolf.biteCooldown = 1.25;
      feedback.sound('hurt');
      feedback.float(player.x, player.y - 42, '−14', '#f3a084');
      feedback.burst(player.x, player.y - 15, '#d18d68', 9);
      if (player.health <= 0) {
        state.status = 'dead';
        state.cause = 'The ember-wolves found a gap. A torch makes them hesitate; a spear and spike walls finish the argument.';
      }
    }
  }
  for (const wolf of state.wolves.filter(candidate => candidate.health <= 0)) {
    state.inventory.hide += 1;
    state.kills += 1;
    state.score += 60;
    feedback.float(wolf.x, wolf.y - 30, '+1 WOLFHIDE', '#f0c585');
    feedback.notify('Ember-wolf defeated. +1 wolfhide.');
  }
  state.wolves = state.wolves.filter(wolf => wolf.health > 0 && distance(wolf, player) < 850);
}

export function strikeWithSpear(state, feedback) {
  const player = state.player;
  if (player.attackCooldown > 0 || player.stamina < 8) return false;
  player.attackCooldown = player.spear ? .43 : .55;
  player.swing = 1;
  player.stamina -= 8;
  const reach = player.spear ? 107 : 60;
  let hit = false;
  for (const wolf of state.wolves) {
    const separation = distance(player, wolf);
    const direction = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    const angle = Math.atan2(Math.sin(direction - player.direction), Math.cos(direction - player.direction));
    if (separation < reach && Math.abs(angle) < 1.25) {
      wolf.health -= player.spear ? 29 : 13;
      wolf.hit = 1;
      wolf.x += Math.cos(direction) * 22;
      wolf.y += Math.sin(direction) * 22;
      feedback.burst(wolf.x, wolf.y - 12, '#efb179', 10);
      feedback.float(wolf.x, wolf.y - 38, player.spear ? '−29' : '−13', '#f6d39c');
      hit = true;
    }
  }
  feedback.sound(hit ? 'hit' : 'swing');
  return hit;
}
