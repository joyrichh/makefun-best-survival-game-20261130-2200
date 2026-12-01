import { clamp, distance } from './math.js';
import { blockedAt, nearestFire, nearestResource } from './world.js';

export function createCastaway() {
  return {
    x: 665, y: 1030, health: 100, hunger: 92, stamina: 100,
    direction: .3, walking: false, walkTime: 0, swing: 0, hurt: 0,
    gatherCooldown: 0, attackCooldown: 0, torch: false, torchFuel: 0,
    spear: false, cloak: false, warm: false, cold: false,
  };
}

export function moveCastaway(state, input, elapsed) {
  const player = state.player;
  let horizontal = Number(input.keys.has('KeyD') || input.keys.has('ArrowRight')) - Number(input.keys.has('KeyA') || input.keys.has('ArrowLeft'));
  let vertical = Number(input.keys.has('KeyS') || input.keys.has('ArrowDown')) - Number(input.keys.has('KeyW') || input.keys.has('ArrowUp'));
  const length = Math.hypot(horizontal, vertical);
  const sprinting = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && player.stamina > 2 && length > 0;
  const speed = sprinting ? 178 : 112;
  player.walking = length > 0;
  if (length > 0) {
    horizontal /= length;
    vertical /= length;
    const targetX = player.x + horizontal * elapsed * speed;
    const targetY = player.y + vertical * elapsed * speed;
    if (!blockedAt(state, targetX, player.y)) player.x = targetX;
    if (!blockedAt(state, player.x, targetY)) player.y = targetY;
    player.walkTime += elapsed * (sprinting ? 15 : 10);
    if (!input.pointer.active) player.direction = Math.atan2(vertical, horizontal);
  }
  player.stamina = clamp(player.stamina + (sprinting ? -24 : 15) * elapsed, 0, 100);
  player.swing = Math.max(0, player.swing - elapsed * 3.7);
  player.hurt = Math.max(0, player.hurt - elapsed * 2);
  player.gatherCooldown = Math.max(0, player.gatherCooldown - elapsed);
  player.attackCooldown = Math.max(0, player.attackCooldown - elapsed);
}

export function updateNeeds(state, time, elapsed, feedback) {
  const player = state.player;
  const fire = nearestFire(state, 145, true);
  const vent = state.world.vents.find(candidate => distance(player, candidate) < candidate.warmthRadius);
  player.ventWarm = Boolean(vent);
  player.ventBurn = Boolean(vent && distance(player, vent) < vent.burnRadius);
  player.warm = Boolean(fire && fire.fuel > 0) || player.ventWarm;
  player.cold = time.cold && !player.warm && !player.cloak;
  player.hunger = clamp(player.hunger - elapsed * (player.walking ? .82 : .7), 0, 100);
  if (player.torch && player.torchFuel > 0) {
    if (time.phase === 'night') state.progress.torchUsedThisNight = true;
    player.torchFuel = Math.max(0, player.torchFuel - elapsed);
    if (player.torchFuel === 0) {
      player.torch = false;
      feedback.notify('Your torch is spent. Add wood with F.', 'warning');
    }
  }
  const coldDamage = player.cold ? 1.35 : 0;
  const starvation = player.hunger <= 0 ? 3 : 0;
  const healing = fire && fire.fuel > 0 && player.hunger > 55 ? .7 : 0;
  const burns = player.ventBurn ? 9 : 0;
  player.health = clamp(player.health + elapsed * (healing - coldDamage - starvation - burns), 0, 100);
  if (player.health <= 0) {
    state.status = 'dead';
    state.cause = burns ? 'The vent core burned through your shelter. Stay in the warm outer ring, away from the glowing center.' : starvation ? 'An empty stomach is a quiet enemy. Gather berries and cook meals at a lit campfire.' : 'The cold found you beyond the firelight. Torches give light, not warmth. Build and fuel a campfire.';
  }
}

export function gatherResource(state, feedback, target = null) {
  const player = state.player;
  if (player.gatherCooldown > 0 || state.blueprint) return false;
  const resource = target || nearestResource(state);
  if (!resource || resource.depleted || distance(player, resource) > 94) return false;
  player.direction = Math.atan2(resource.y - player.y, resource.x - player.x);
  player.swing = 1;
  player.gatherCooldown = .38;
  resource.shake = 1;
  resource.hits -= 1;
  feedback.burst(resource.x, resource.y - 12, resource.kind === 'stone' ? '#c2c7ad' : '#c6b17b', 7);
  feedback.sound('gather');
  if (resource.hits <= 0) {
    resource.depleted = true;
    resource.regrow = 68;
    let message = '';
    if (resource.kind === 'tree') {
      state.inventory.wood += 3;
      state.inventory.fiber += 1;
      state.progress.wood = true;
      state.progress.fiber = true;
      message = '+3 wood  +1 fiber';
    } else if (resource.kind === 'stone') {
      state.inventory.stone += 3;
      state.progress.stone = true;
      message = '+3 stone';
    } else {
      state.inventory.berry += 4;
      state.inventory.fiber += 1;
      state.progress.fiber = true;
      message = '+4 berries  +1 fiber';
    }
    state.gathered += 1;
    state.score += 12;
    feedback.float(resource.x, resource.y - 45, message.toUpperCase(), '#f4dfa4');
    feedback.notify(message + ' · Nothing wasted.');
  }
  return true;
}

export function eatFood(state, feedback) {
  if (state.player.hunger >= 99 && state.player.health >= 99) {
    feedback.notify('Save it. You are already well fed.');
    return false;
  }
  const cooked = state.inventory.meal > 0;
  const item = cooked ? 'meal' : 'berry';
  if (state.inventory[item] <= 0) {
    feedback.notify('Nothing to eat. Find the red berry bushes.', 'warning');
    return false;
  }
  state.inventory[item] -= 1;
  state.player.hunger = clamp(state.player.hunger + (cooked ? 42 : 17), 0, 100);
  state.player.health = clamp(state.player.health + (cooked ? 18 : 3), 0, 100);
  feedback.float(state.player.x, state.player.y - 45, cooked ? '+42 HUNGER · +18 HEALTH' : '+17 HUNGER', '#d4dc9b');
  feedback.sound('eat');
  feedback.notify(cooked ? 'Warm food. A little more hope.' : 'Berries eaten. Cook two at a fire for a better meal.');
  return true;
}

export function fuelLight(state, feedback, torchOnly = false) {
  const fire = torchOnly ? null : nearestFire(state, 105);
  const cost = fire ? 2 : 1;
  if (state.inventory.wood < cost) {
    feedback.notify(`You need ${cost} wood to feed the ${fire ? 'fire' : 'torch'}.`, 'warning');
    return false;
  }
  if (!fire && state.player.torchFuel <= 0 && !state.equipment.torch) {
    feedback.notify('Build a campfire or craft a torch first.', 'warning');
    return false;
  }
  if (fire && fire.fuel >= 90) {
    feedback.notify('The fire has enough fuel. Save your wood.');
    return false;
  }
  if (!fire && state.player.torchFuel >= 80) {
    feedback.notify('The torch is full. Save your wood.');
    return false;
  }
  state.inventory.wood -= cost;
  if (fire) {
    fire.fuel = Math.min(100, fire.fuel + 32);
    state.progress.fireFueled = true;
  }
  else {
    state.player.torchFuel = Math.min(90, state.player.torchFuel + 35);
    state.player.torch = true;
  }
  feedback.sound('craft');
  feedback.notify(fire ? 'The campfire catches. +32 seconds of warmth.' : 'Your torch burns bright again. +35 seconds of light.');
  return true;
}

export function toggleTorch(state, feedback) {
  if (!state.equipment.torch) {
    feedback.notify('Craft a torch first: 2 wood + 2 fiber. Press C.', 'warning');
    return;
  }
  if (state.player.torchFuel <= 0) {
    fuelLight(state, feedback, true);
    return;
  }
  state.player.torch = !state.player.torch;
  feedback.notify(state.player.torch ? 'Torch raised. Light, not warmth; later packs will brave it.' : 'Torch lowered. Fuel saved.');
}
