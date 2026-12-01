import { hashPoint, seededRandom } from './math.js';
import { CAMP, WORLD_HEIGHT, WORLD_WIDTH, islandContour, terrainAt } from './world.js';

export function paintIslandGround() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const context = canvas.getContext('2d');
  const palettes = {
    water: ['#28565a', '#29575a', '#2b595b', '#2a5759', '#2b5a5b'],
    sand: ['#aa9c6b', '#b2a474', '#b0a16f', '#a99b69', '#b4a576'],
    grass: ['#536c43', '#536b44', '#566f46', '#587046', '#526b43'],
    basalt: ['#555e4f', '#59604f', '#515b4e', '#5e6352', '#555d50'],
    dirt: ['#727648', '#737548', '#74754a', '#707247', '#75784b'],
  };
  for (let vertical = 0; vertical < WORLD_HEIGHT; vertical += 16) {
    for (let horizontal = 0; horizontal < WORLD_WIDTH; horizontal += 16) {
      let terrain = terrainAt(horizontal + 8, vertical + 8);
      const contour = islandContour(horizontal, vertical);
      const variant = Math.floor(hashPoint(horizontal, vertical) * 5);
      const clearing = Math.hypot((horizontal - CAMP.x) / 215, (vertical - CAMP.y) / 150);
      if (terrain === 'grass' && clearing < 1 + hashPoint(vertical, horizontal) * .15) terrain = 'dirt';
      context.fillStyle = palettes[terrain][variant];
      context.fillRect(horizontal, vertical, 16, 16);
      const fleckX = horizontal + Math.floor(hashPoint(horizontal + 19, vertical) * 7) * 2;
      const fleckY = vertical + Math.floor(hashPoint(horizontal, vertical + 77) * 7) * 2;
      if (terrain === 'water') {
        if (contour < 1.095) {
          context.fillStyle = '#63877a';
          context.globalAlpha = .65;
          context.fillRect(horizontal, vertical, 16, 16);
          context.globalAlpha = 1;
        }
        if (variant === 2) {
          context.fillStyle = contour < 1.08 ? '#a8bba0' : '#41716e';
          context.fillRect(fleckX, fleckY, 7, 2);
        }
      } else {
        context.fillStyle = terrain === 'sand' ? '#c7b785' : terrain === 'basalt' ? '#747a60' : '#7c8b55';
        context.globalAlpha = .35;
        context.fillRect(fleckX, fleckY, 3, 2);
        if (variant === 1) context.fillRect(fleckX + 4, fleckY + 5, 2, 2);
        context.globalAlpha = 1;
      }
    }
  }
  context.strokeStyle = '#a7996355';
  context.lineWidth = 24;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(470, 1270);
  context.bezierCurveTo(470, 1140, 670, 1100, 750, 1040);
  context.bezierCurveTo(850, 970, 870, 880, 980, 810);
  context.stroke();
  const random = seededRandom(919201);
  for (let count = 0; count < 3000; count += 1) {
    const horizontal = Math.floor(random() * WORLD_WIDTH / 2) * 2;
    const vertical = Math.floor(random() * WORLD_HEIGHT / 2) * 2;
    const terrain = terrainAt(horizontal, vertical);
    if (terrain === 'water') continue;
    context.fillStyle = terrain === 'sand' ? '#d6c38b66' : '#283c2b33';
    context.fillRect(horizontal, vertical, 2 + Math.floor(random() * 3) * 2, 2);
  }
  const summit = { x: 1620, y: 430 };
  for (let terrace = 0; terrace < 6; terrace += 1) {
    const radius = 235 - terrace * 30;
    context.fillStyle = ['#5d6452', '#626652', '#727159', '#7b765b', '#79715a', '#4b5146'][terrace];
    context.beginPath();
    for (let corner = 0; corner < 12; corner += 1) {
      const angle = corner / 12 * Math.PI * 2;
      const horizontal = Math.round((summit.x + Math.cos(angle) * (radius + (corner % 3) * 7)) / 8) * 8;
      const vertical = Math.round((summit.y + Math.sin(angle) * radius * .7 - terrace * 7) / 8) * 8;
      if (corner === 0) context.moveTo(horizontal, vertical);
      else context.lineTo(horizontal, vertical);
    }
    context.closePath();
    context.fill();
  }
  context.fillStyle = '#c56b3b';
  context.fillRect(summit.x - 33, summit.y - 63, 64, 19);
  context.fillStyle = '#e5a153';
  context.fillRect(summit.x - 22, summit.y - 59, 42, 8);
  context.strokeStyle = '#ad6940';
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(summit.x + 46, summit.y - 35);
  context.lineTo(summit.x + 73, summit.y - 8);
  context.lineTo(summit.x + 68, summit.y + 17);
  context.lineTo(summit.x + 100, summit.y + 45);
  context.stroke();
  return canvas;
}
