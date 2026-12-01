import { clamp, distance, TAU } from './math.js';
import { canPlaceStructure } from './crafting.js';
import { timeOfDay } from './day-night.js';
import { paintIslandGround } from './terrain-art.js';
import { WORLD_HEIGHT, WORLD_WIDTH } from './world.js';
import { drawBerryBush, drawCampfire, drawCastaway, drawDepletedResource, drawEmberWolf, drawRock, drawSailShelter, drawSpikeWall, drawTree } from './sprite-art.js';

const FIELD_WIDTH = 932;
const FIELD_TOP = 82;
const FIELD_BOTTOM = 634;

function lightGradient(context, horizontal, vertical, radius, strength) {
  const gradient = context.createRadialGradient(horizontal, vertical, 8, horizontal, vertical, radius);
  gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
  gradient.addColorStop(.35, `rgba(0,0,0,${strength * .92})`);
  gradient.addColorStop(.7, `rgba(0,0,0,${strength * .43})`);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(horizontal - radius, vertical - radius, radius * 2, radius * 2);
}

function fieldLabel(context, text, horizontal, vertical, color = '#e8dfb6') {
  context.font = 'bold 11px "Trebuchet MS", sans-serif';
  context.textAlign = 'center';
  const width = context.measureText(text).width + 16;
  context.fillStyle = '#142a22dd';
  context.fillRect(horizontal - width / 2, vertical - 13, width, 21);
  context.fillStyle = color;
  context.fillText(text, horizontal, vertical + 1);
}

export function createIslandRenderer(canvas) {
  const context = canvas.getContext('2d', { alpha: false });
  context.imageSmoothingEnabled = false;
  const ground = paintIslandGround();
  const darknessCanvas = document.createElement('canvas');
  darknessCanvas.width = canvas.width;
  darknessCanvas.height = canvas.height;
  const darkness = darknessCanvas.getContext('2d');

  function drawGroundDetails(state, camera, animation) {
    for (const vent of state.world.vents) {
      context.strokeStyle = '#e7b66a77';
      context.lineWidth = 2;
      context.setLineDash([7, 7]);
      context.beginPath();
      context.arc(vent.x, vent.y, vent.warmthRadius, 0, TAU);
      context.stroke();
      context.setLineDash([]);
      const heat = context.createRadialGradient(vent.x, vent.y, 4, vent.x, vent.y, vent.burnRadius);
      heat.addColorStop(0, '#ffda85');
      heat.addColorStop(.4, '#e67d3c');
      heat.addColorStop(1, '#713e2c');
      context.fillStyle = heat;
      context.beginPath();
      context.arc(vent.x, vent.y, vent.burnRadius, 0, TAU);
      context.fill();
      context.strokeStyle = '#efdebd99';
      for (let plume = 0; plume < 3; plume += 1) {
        const drift = Math.sin(animation * 2 + plume) * 8;
        context.beginPath();
        context.moveTo(vent.x - 12 + plume * 12, vent.y - 10);
        context.quadraticCurveTo(vent.x + drift, vent.y - 35, vent.x - 10 + plume * 12 + drift, vent.y - 58);
        context.stroke();
      }
      fieldLabel(context, 'VENT: WARM RIM / BURNING CORE', vent.x, vent.y + 48, '#f7cc8c');
    }
    for (const decoration of state.world.decorations) {
      if (decoration.x < camera.x - 10 || decoration.x > camera.x + FIELD_WIDTH + 10 || decoration.y < camera.y + FIELD_TOP - 10 || decoration.y > camera.y + FIELD_BOTTOM + 10) continue;
      const horizontal = Math.round(decoration.x);
      const vertical = Math.round(decoration.y);
      if (decoration.kind === 'grass') {
        context.strokeStyle = decoration.variant > .5 ? '#8b9c5d' : '#344f35';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(horizontal - 5, vertical);
        context.lineTo(horizontal - 7, vertical - 7);
        context.moveTo(horizontal, vertical);
        context.lineTo(horizontal + Math.sin(animation + horizontal) * 2, vertical - 10);
        context.moveTo(horizontal + 3, vertical);
        context.lineTo(horizontal + 6, vertical - 5);
        context.stroke();
      } else {
        context.fillStyle = '#657b43';
        context.fillRect(horizontal, vertical - 5, 2, 6);
        context.fillStyle = decoration.variant > .85 ? '#cc9b57' : '#b6ba79';
        context.fillRect(horizontal - 2, vertical - 7, 5, 4);
      }
    }
    context.strokeStyle = '#a1c2ad55';
    context.lineWidth = 2;
    for (let index = 0; index < 25; index += 1) {
      const horizontal = 140 + (index * 79) % 480;
      const vertical = 1130 + (index * 53) % 420;
      if ((horizontal - 1130) ** 2 / 1050 ** 2 + (vertical - 740) ** 2 / 800 ** 2 < 1.08) continue;
      const shift = Math.sin(animation * .8 + index) * 7;
      context.beginPath();
      context.moveTo(horizontal + shift, vertical);
      context.lineTo(horizontal + 17 + shift, vertical);
      context.lineTo(horizontal + 20 + shift, vertical - 2);
      context.stroke();
    }
    context.fillStyle = '#7b6a4633';
    for (let index = 0; index < 6; index += 1) {
      context.fillRect(640 + index * 9, 1058 + index * 7, 4, 2);
      context.fillRect(647 + index * 9, 1060 + index * 7, 4, 2);
    }
  }

  function drawResourceTarget(state) {
    const resource = state.target;
    if (!resource || resource.depleted || state.blueprint || state.wolves.some(wolf => distance(wolf, state.player) < 120)) return;
    context.strokeStyle = '#e2c485';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(resource.x, resource.y + 1, 34, 14, 0, 0, TAU);
    context.stroke();
    if (resource.hits < resource.maxHits) {
      context.fillStyle = '#1d382a';
      context.fillRect(resource.x - 22, resource.y + 20, 44, 4);
      context.fillStyle = '#edc279';
      context.fillRect(resource.x - 22, resource.y + 20, 44 * (1 - resource.hits / resource.maxHits), 4);
    }
  }

  function drawFirelight(state, time, camera, animation) {
    darkness.clearRect(0, 0, canvas.width, canvas.height);
    darkness.globalCompositeOperation = 'source-over';
    darkness.fillStyle = `rgba(5,18,27,${time.darkness * .89})`;
    darkness.fillRect(0, 0, FIELD_WIDTH, FIELD_BOTTOM);
    darkness.globalCompositeOperation = 'destination-out';
    const lights = state.world.structures.filter(structure => structure.kind === 'campfire' && structure.fuel > 0).map(structure => ({ x: structure.x, y: structure.y - 16, radius: 220 + Math.sin(animation * 9) * 5 }));
    for (const vent of state.world.vents) lights.push({ x: vent.x, y: vent.y, radius: 125 });
    if (state.player.torch && state.player.torchFuel > 0) lights.push({ x: state.player.x - 15, y: state.player.y - 40, radius: 165 });
    lightGradient(darkness, state.player.x - camera.x, state.player.y - camera.y, 115, .18);
    for (const light of lights) lightGradient(darkness, light.x - camera.x, light.y - camera.y, light.radius, .96);
    darkness.globalCompositeOperation = 'source-over';
    context.drawImage(darknessCanvas, 0, 0);
    for (const light of lights) {
      const horizontal = light.x - camera.x;
      const vertical = light.y - camera.y;
      const glow = context.createRadialGradient(horizontal, vertical, 2, horizontal, vertical, light.radius * .75);
      glow.addColorStop(0, `rgba(255,166,63,${.12 + time.darkness * .18})`);
      glow.addColorStop(.45, `rgba(232,148,62,${.06 + time.darkness * .06})`);
      glow.addColorStop(1, 'rgba(232,148,62,0)');
      context.fillStyle = glow;
      context.fillRect(horizontal - light.radius, vertical - light.radius, light.radius * 2, light.radius * 2);
    }
  }

  function drawWeather(time, animation) {
    if (time.ash) {
      context.fillStyle = '#9eaa9b0c';
      context.fillRect(0, FIELD_TOP, FIELD_WIDTH, FIELD_BOTTOM - FIELD_TOP);
      const haze = context.createRadialGradient(450, 360, 120, 450, 360, 560);
      haze.addColorStop(0, 'rgba(114,122,105,0)');
      haze.addColorStop(.6, 'rgba(103,115,102,.05)');
      haze.addColorStop(1, 'rgba(91,108,101,.25)');
      context.fillStyle = haze;
      context.fillRect(0, FIELD_TOP, FIELD_WIDTH, FIELD_BOTTOM - FIELD_TOP);
      for (let index = 0; index < 90; index += 1) {
        const horizontal = (index * 137.71 - animation * (12 + index % 4) + FIELD_WIDTH * 10) % FIELD_WIDTH;
        const vertical = FIELD_TOP + (index * 67.39 + animation * (17 + index % 5)) % (FIELD_BOTTOM - FIELD_TOP);
        context.fillStyle = index % 7 === 0 ? '#e5bd8277' : '#d9dfcd55';
        context.fillRect(Math.round(horizontal), Math.round(vertical), index % 4 === 0 ? 4 : 2, 2);
      }
    } else {
      for (let index = 0; index < 15; index += 1) {
        const horizontal = (index * 137 + animation * 5) % FIELD_WIDTH;
        const vertical = FIELD_TOP + 25 + ((index * 83 + Math.sin(animation * .7 + index) * 8) % 480);
        context.fillStyle = '#f7e6ab44';
        context.fillRect(horizontal, vertical, 2, 2);
      }
    }
  }

  function drawCompass(state) {
    const horizontal = 853;
    const vertical = 166;
    context.fillStyle = '#19342ee8';
    context.strokeStyle = '#b8b48099';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(horizontal, vertical, 49, 0, TAU);
    context.fill();
    context.stroke();
    context.save();
    context.beginPath();
    context.arc(horizontal, vertical, 44, 0, TAU);
    context.clip();
    context.fillStyle = '#7a8851';
    context.beginPath();
    context.ellipse(horizontal + 11, vertical - 12, 40, 36, -.45, 0, TAU);
    context.fill();
    context.fillStyle = '#566a41';
    context.beginPath();
    context.ellipse(horizontal + 13, vertical - 13, 35, 32, -.45, 0, TAU);
    context.fill();
    context.fillStyle = '#9b9570';
    context.beginPath();
    context.moveTo(horizontal + 13, vertical - 38);
    context.lineTo(horizontal + 25, vertical - 13);
    context.lineTo(horizontal + 4, vertical - 13);
    context.fill();
    const playerX = horizontal + (state.player.x - 1130) * .038 + 11;
    const playerY = vertical + (state.player.y - 740) * .044 - 12;
    context.fillStyle = '#f9d28a';
    context.beginPath();
    context.arc(playerX, playerY, 3, 0, TAU);
    context.fill();
    context.strokeStyle = '#f9d28a55';
    context.beginPath();
    context.arc(playerX, playerY, 6, 0, TAU);
    context.stroke();
    for (const wolf of state.wolves) {
      context.fillStyle = '#d38059';
      context.fillRect(horizontal + (wolf.x - 1130) * .038 + 10, vertical + (wolf.y - 740) * .044 - 13, 2, 2);
    }
    context.restore();
    context.fillStyle = '#d7d5ac';
    context.font = 'bold 9px "Trebuchet MS", sans-serif';
    context.textAlign = 'center';
    context.fillText('N', horizontal, vertical - 55);
    context.fillStyle = '#dae0bf';
    context.font = '10px "Trebuchet MS", sans-serif';
    context.fillText(distance(state.player, { x: 1620, y: 430 }) < 430 ? 'EMBER SLOPE' : 'CINDERCOAST', horizontal, vertical + 64);
  }

  function projectPointer(state, input) {
    state.camera = {
      x: clamp(Math.round(state.player.x - 450), 0, WORLD_WIDTH - FIELD_WIDTH),
      y: clamp(Math.round(state.player.y - 365), 0, WORLD_HEIGHT - FIELD_BOTTOM),
    };
    input.pointer.x = input.screenPointer.x + state.camera.x;
    input.pointer.y = input.screenPointer.y + state.camera.y;
    if (input.pointer.active) state.player.direction = Math.atan2(input.pointer.y - state.player.y, input.pointer.x - state.player.x);
  }

  function render(state, input) {
    const animation = state.capture ? state.captureTime : state.animation;
    const time = timeOfDay(state);
    projectPointer(state, input);
    const camera = state.camera;
    context.fillStyle = '#162b24';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.beginPath();
    context.rect(0, FIELD_TOP, FIELD_WIDTH, FIELD_BOTTOM - FIELD_TOP);
    context.clip();
    context.save();
    context.translate(-camera.x, -camera.y);
    context.drawImage(ground, 0, 0);
    drawGroundDetails(state, camera, animation);
    drawResourceTarget(state);
    const visible = entity => entity.x > camera.x - 100 && entity.x < camera.x + FIELD_WIDTH + 100 && entity.y > camera.y + FIELD_TOP - 20 && entity.y < camera.y + FIELD_BOTTOM + 140;
    const objects = [
      ...state.world.resources.filter(visible).map(resource => ({ depth: resource.y, kind: 'resource', entity: resource })),
      ...state.world.structures.filter(visible).map(structure => ({ depth: structure.y, kind: 'structure', entity: structure })),
      ...state.wolves.filter(visible).map(wolf => ({ depth: wolf.y, kind: 'wolf', entity: wolf })),
      { depth: state.world.wreck.y, kind: 'wreck', entity: state.world.wreck },
      { depth: state.player.y, kind: 'player', entity: state.player },
    ].sort((first, second) => first.depth - second.depth);
    for (const object of objects) {
      if (object.kind === 'resource') {
        const resource = object.entity;
        if (resource.depleted) drawDepletedResource(context, resource);
        else if (resource.kind === 'tree') drawTree(context, resource, animation);
        else if (resource.kind === 'stone') drawRock(context, resource);
        else drawBerryBush(context, resource);
      } else if (object.kind === 'structure') {
        if (object.entity.kind === 'campfire') drawCampfire(context, object.entity, animation);
        else drawSpikeWall(context, object.entity);
      } else if (object.kind === 'wolf') drawEmberWolf(context, object.entity, animation);
      else if (object.kind === 'wreck') drawSailShelter(context, object.entity);
      else drawCastaway(context, object.entity, animation);
    }
    if (state.blueprint && input.pointer.active) {
      const valid = canPlaceStructure(state, input.pointer.x, input.pointer.y);
      const ghost = { x: input.pointer.x, y: input.pointer.y, fuel: 72, health: 140 };
      context.globalAlpha = .6;
      if (state.blueprint === 'campfire') drawCampfire(context, ghost, animation, true);
      else drawSpikeWall(context, ghost);
      context.globalAlpha = 1;
      context.strokeStyle = valid ? '#c6d6a3' : '#dc906c';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(ghost.x, ghost.y + 3, 42, 18, 0, 0, TAU);
      context.stroke();
    }
    for (const particle of state.particles) {
      context.globalAlpha = Math.min(1, particle.life * 2);
      context.fillStyle = particle.color;
      context.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    context.globalAlpha = 1;
    context.restore();
    drawFirelight(state, time, camera, animation);
    const vignette = context.createRadialGradient(450, 365, 180, 450, 365, 590);
    vignette.addColorStop(0, '#0a211b00');
    vignette.addColorStop(1, time.phase === 'night' ? '#0210187a' : '#173c2540');
    context.fillStyle = vignette;
    context.fillRect(0, FIELD_TOP, FIELD_WIDTH, FIELD_BOTTOM - FIELD_TOP);
    context.save();
    context.translate(-camera.x, -camera.y);
    for (const structure of state.world.structures.filter(visible)) {
      if (structure.kind === 'campfire') {
        fieldLabel(context, structure.fuel > 0 ? `CAMPFIRE · ${Math.ceil(structure.fuel)}s FUEL` : 'CAMPFIRE · NEEDS WOOD', structure.x, structure.y + 36, structure.fuel > 15 ? '#e6ce99' : '#efa67c');
        context.fillStyle = '#152a21';
        context.fillRect(structure.x - 24, structure.y + 46, 48, 3);
        context.fillStyle = '#e3a259';
        context.fillRect(structure.x - 24, structure.y + 46, 48 * structure.fuel / 100, 3);
      }
    }
    for (const wolf of state.wolves.filter(visible)) {
      if (time.darkness > .3) {
        const flip = Math.cos(wolf.direction) < 0 ? -1 : 1;
        context.fillStyle = '#f6bd75';
        context.fillRect(wolf.x + 25 * flip, wolf.y - 27, 3, 2);
      }
      if (distance(wolf, state.player) < 430 || wolf.health < wolf.maxHealth) {
        fieldLabel(context, wolf.fleeing ? 'REPELLED BY LIGHT' : 'EMBER-WOLF', wolf.x, wolf.y - 57, wolf.fleeing ? '#d5bf88' : '#edb086');
        context.fillStyle = '#192a22';
        context.fillRect(wolf.x - 23, wolf.y - 40, 46, 3);
        context.fillStyle = '#cf815a';
        context.fillRect(wolf.x - 23, wolf.y - 40, 46 * Math.max(0, wolf.health) / wolf.maxHealth, 3);
      }
    }
    for (const floating of state.floating) {
      context.globalAlpha = Math.min(1, floating.life * 2);
      context.font = 'bold 12px "Trebuchet MS", sans-serif';
      context.textAlign = 'center';
      context.shadowColor = '#1c3025';
      context.shadowBlur = 5;
      context.fillStyle = floating.color;
      context.fillText(floating.text, floating.x, floating.y);
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    context.restore();
    drawWeather(time, animation);
    if (state.player.health < 40 || state.player.hurt > 0) {
      const injury = context.createRadialGradient(450, 365, 120, 450, 365, 570);
      injury.addColorStop(0, '#a43e2c00');
      injury.addColorStop(1, `rgba(139,49,35,${Math.max(.2, state.player.hurt * .5)})`);
      context.fillStyle = injury;
      context.fillRect(0, FIELD_TOP, FIELD_WIDTH, FIELD_BOTTOM - FIELD_TOP);
    }
    drawCompass(state);
    context.restore();
  }

  return { render, projectPointer };
}
