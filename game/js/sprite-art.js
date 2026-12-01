import { TAU } from './math.js';
import { WALL_FOOTPRINT } from './world.js';

function polygon(context, color, points) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) context.lineTo(point[0], point[1]);
  context.closePath();
  context.fill();
}

function shadow(context, horizontal, vertical, width, height = 10) {
  context.fillStyle = '#172f2760';
  context.beginPath();
  context.ellipse(horizontal, vertical, width, height, -.15, 0, TAU);
  context.fill();
}

function leafCluster(context, horizontal, vertical, width, height, color) {
  polygon(context, color, [
    [horizontal - width, vertical - height * .2], [horizontal - width * .7, vertical - height * .2],
    [horizontal - width * .7, vertical - height * .7], [horizontal - width * .3, vertical - height * .7],
    [horizontal - width * .3, vertical - height], [horizontal + width * .35, vertical - height],
    [horizontal + width * .35, vertical - height * .75], [horizontal + width * .78, vertical - height * .75],
    [horizontal + width * .78, vertical - height * .35], [horizontal + width, vertical - height * .35],
    [horizontal + width, vertical], [horizontal + width * .65, vertical],
    [horizontal + width * .65, vertical + height * .22], [horizontal - width * .6, vertical + height * .22],
    [horizontal - width * .6, vertical], [horizontal - width, vertical],
  ]);
}

export function drawTree(context, resource, animation) {
  const sway = resource.shake > 0 ? Math.sin(animation * 48) * resource.shake * 5 : Math.sin(animation * 1.3 + resource.x) * .5;
  context.save();
  context.translate(Math.round(resource.x + sway), Math.round(resource.y));
  shadow(context, 13, 2, 38, 12);
  context.fillStyle = '#4a412b';
  context.fillRect(-7, -40, 15, 41);
  context.fillStyle = '#8a7344';
  context.fillRect(-6, -37, 5, 35);
  context.fillStyle = '#ac8e52';
  context.fillRect(-5, -27, 2, 22);
  polygon(context, '#4e4b2f', [[-5, -8], [-18, 5], [-2, 1], [13, 5], [6, -10]]);
  const autumn = resource.variant === 3;
  if (resource.variant % 2 === 0) {
    const dark = autumn ? '#63623a' : '#294f35';
    const mid = autumn ? '#8b8243' : '#3d6640';
    const light = autumn ? '#b0a259' : '#668353';
    polygon(context, dark, [[0, -119], [-20, -86], [-11, -86], [-35, -56], [-24, -56], [-49, -25], [-33, -18], [-16, -22], [0, -15], [18, -23], [34, -19], [46, -29], [24, -55], [34, -55], [12, -85], [21, -85]]);
    polygon(context, mid, [[-2, -117], [-19, -87], [-10, -88], [-32, -58], [-22, -59], [-44, -29], [-15, -35], [0, -28], [1, -71], [10, -83]]);
    polygon(context, light, [[-2, -113], [-13, -92], [-4, -94], [-23, -66], [-11, -70], [-33, -39], [-13, -43], [-3, -39], [-2, -69], [4, -87]]);
    context.fillStyle = '#9baf6d88';
    context.fillRect(-9, -85, 7, 3);
    context.fillRect(-24, -54, 10, 3);
    context.fillRect(12, -46, 9, 3);
  } else {
    leafCluster(context, 7, -37, 44, 53, autumn ? '#666b3c' : '#294f36');
    leafCluster(context, -18, -58, 30, 47, autumn ? '#a08c46' : '#557848');
    leafCluster(context, 18, -61, 32, 45, autumn ? '#8e8242' : '#406b42');
    leafCluster(context, 1, -84, 30, 33, autumn ? '#bb9e51' : '#6c8a54');
    leafCluster(context, -17, -66, 19, 25, autumn ? '#c3a359' : '#7d965d');
    leafCluster(context, 24, -42, 18, 18, autumn ? '#a9974b' : '#5c7e4c');
    context.fillStyle = autumn ? '#d4b768' : '#94a568';
    for (let index = 0; index < 6; index += 1) context.fillRect(-28 + index * 10, -77 + (index % 3) * 14, 5, 2);
  }
  context.restore();
}

export function drawRock(context, resource) {
  const horizontal = Math.round(resource.x);
  const vertical = Math.round(resource.y);
  shadow(context, horizontal + 5, vertical + 1, 29, 9);
  context.save();
  context.translate(horizontal, vertical);
  polygon(context, '#66766a', [[-26, -4], [-23, -20], [-8, -32], [14, -29], [28, -14], [25, 2], [2, 8]]);
  polygon(context, '#a2ad8c', [[-23, -20], [-8, -32], [14, -29], [9, -14], [-6, -11]]);
  polygon(context, '#88977b', [[-23, -20], [-6, -11], [2, 8], [-26, -4]]);
  polygon(context, '#506859', [[9, -14], [14, -29], [28, -14], [25, 2], [2, 8], [-6, -11]]);
  context.fillStyle = '#c0c0a0';
  context.fillRect(-10, -27, 12, 3);
  context.fillStyle = '#6c855b';
  context.fillRect(13, -5, 11, 3);
  context.fillRect(17, -9, 5, 3);
  context.restore();
}

export function drawBerryBush(context, resource) {
  context.save();
  context.translate(Math.round(resource.x), Math.round(resource.y));
  shadow(context, 3, 0, 24, 7);
  leafCluster(context, -5, -6, 20, 21, '#325c39');
  leafCluster(context, 9, -13, 18, 22, '#4d7641');
  leafCluster(context, -7, -18, 16, 16, '#6a8b4e');
  if (!resource.depleted) {
    for (const point of [[-17, -13], [-7, -26], [8, -25], [18, -14], [1, -9]]) {
      context.fillStyle = '#8e3f35';
      context.fillRect(point[0] - 1, point[1], 7, 7);
      context.fillStyle = '#da7e58';
      context.fillRect(point[0], point[1], 4, 3);
      context.fillStyle = '#edb17b';
      context.fillRect(point[0], point[1], 2, 1);
    }
  }
  context.restore();
}

export function drawDepletedResource(context, resource) {
  if (resource.kind === 'berry') {
    drawBerryBush(context, resource);
    return;
  }
  if (resource.kind === 'tree') {
    context.fillStyle = '#665336';
    context.fillRect(resource.x - 10, resource.y - 7, 20, 9);
    context.fillStyle = '#b29359';
    context.fillRect(resource.x - 10, resource.y - 9, 20, 5);
    context.fillStyle = '#7e6941';
    context.fillRect(resource.x - 5, resource.y - 8, 9, 2);
  } else {
    context.fillStyle = '#859075';
    context.fillRect(resource.x - 12, resource.y - 5, 8, 5);
    context.fillRect(resource.x + 7, resource.y - 3, 5, 3);
  }
}

export function drawCampfire(context, structure, animation, preview = false) {
  context.save();
  context.translate(Math.round(structure.x), Math.round(structure.y));
  shadow(context, 4, 2, 36, 12);
  context.fillStyle = '#655d3c';
  context.beginPath();
  context.ellipse(0, 0, 31, 15, 0, 0, TAU);
  context.fill();
  for (let index = 0; index < 9; index += 1) {
    const angle = index / 9 * TAU;
    const horizontal = Math.round(Math.cos(angle) * 27);
    const vertical = Math.round(Math.sin(angle) * 12);
    context.fillStyle = index < 5 ? '#9c9d80' : '#7e886f';
    context.fillRect(horizontal - 5, vertical - 5, 11, 8);
    context.fillStyle = '#bdba94';
    context.fillRect(horizontal - 5, vertical - 5, 7, 2);
  }
  polygon(context, '#64482c', [[-21, -4], [-16, -9], [21, 6], [17, 11]]);
  polygon(context, '#8c6337', [[-17, 6], [15, -10], [20, -5], [-13, 11]]);
  if (structure.fuel > 0 || preview) {
    const flicker = Math.sin(animation * 12) * 3;
    polygon(context, '#b94e2e', [[-15, -8], [-18, -21], [-8, -17], [-9, -36 - flicker], [0, -29], [7, -47 + flicker], [13, -22], [21, -29], [16, -6], [4, 2]]);
    polygon(context, '#ee8a41', [[-12, -9], [-10, -27], [-3, -20], [5, -40 + flicker], [10, -19], [15, -21], [10, -5], [1, 0]]);
    polygon(context, '#f5bf61', [[-6, -9], [-3, -24], [2, -18], [7, -29], [9, -12], [3, -2], [-2, -2]]);
    polygon(context, '#fce5a0', [[-3, -6], [1, -17], [5, -11], [3, -3]]);
    for (let index = 0; index < 5; index += 1) {
      const rise = (animation * 19 + index * 17) % 78;
      context.globalAlpha = 1 - rise / 78;
      context.fillStyle = '#ffd582';
      context.fillRect(Math.sin(rise * .05 + index) * 14, -22 - rise, 2, 3);
    }
  } else {
    context.fillStyle = '#343d30';
    context.fillRect(-11, -8, 22, 10);
  }
  context.restore();
}

export function drawSpikeWall(context, structure) {
  context.save();
  context.translate(Math.round(structure.x) - 2, Math.round(structure.y));
  context.scale(WALL_FOOTPRINT.width / 86, WALL_FOOTPRINT.depth / 34);
  shadow(context, 4, 3, 43, 9);
  for (let index = 0; index < 6; index += 1) {
    const horizontal = -37 + index * 14;
    const top = -35 - (index % 2) * 9;
    polygon(context, structure.hit ? '#ca9860' : '#80683d', [[horizontal, 5], [horizontal, top], [horizontal + 6, top - 10], [horizontal + 12, top], [horizontal + 12, 5]]);
    polygon(context, '#b69a61', [[horizontal, top], [horizontal + 6, top - 10], [horizontal + 6, 5], [horizontal + 2, 5]]);
    context.fillStyle = '#d6bd7d';
    context.fillRect(horizontal + 2, top, 2, 20);
  }
  context.fillStyle = '#514c2e';
  context.fillRect(-41, -19, 86, 6);
  context.fillRect(-40, -2, 84, 5);
  context.fillStyle = '#aa9360';
  context.fillRect(-40, -20, 84, 2);
  context.strokeStyle = '#c8b883';
  context.lineWidth = 2;
  for (const horizontal of [-29, 14]) {
    context.beginPath();
    context.moveTo(horizontal, -24);
    context.lineTo(horizontal + 9, -10);
    context.moveTo(horizontal + 9, -24);
    context.lineTo(horizontal, -10);
    context.stroke();
  }
  if (structure.health < 140) {
    context.fillStyle = '#233b2b';
    context.fillRect(-30, 11, 60, 3);
    context.fillStyle = '#c3b87a';
    context.fillRect(-30, 11, 60 * structure.health / 140, 3);
  }
  context.restore();
}

export function drawSailShelter(context, wreck) {
  context.save();
  context.translate(wreck.x, wreck.y);
  shadow(context, 9, 10, 66, 16);
  polygon(context, '#443f2b', [[-61, 19], [-14, -47], [4, -52], [59, 14]]);
  polygon(context, '#b1aa75', [[-56, 8], [-9, -55], [16, -52], [60, 10], [17, 18]]);
  polygon(context, '#8a9367', [[-55, 8], [-9, -55], [15, 15]]);
  polygon(context, '#c2b986', [[-9, -55], [15, -52], [60, 10], [17, 18], [4, -8]]);
  polygon(context, '#a6a175', [[14, -50], [38, -20], [35, -13], [45, -4], [58, 10], [17, 16], [8, -7]]);
  polygon(context, '#263f30', [[-40, 8], [-9, -40], [4, 13]]);
  context.strokeStyle = '#d0c08b';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(-9, -55);
  context.lineTo(-81, 22);
  context.moveTo(15, -52);
  context.lineTo(82, 23);
  context.stroke();
  context.fillStyle = '#7b5e3c';
  context.fillRect(-83, 16, 4, 10);
  context.fillRect(80, 18, 4, 10);
  context.fillStyle = '#705838';
  context.fillRect(48, 11, 28, 21);
  context.fillStyle = '#a48d57';
  context.fillRect(48, 8, 28, 7);
  context.fillStyle = '#454b30';
  context.fillRect(54, 8, 3, 24);
  context.fillRect(68, 8, 3, 24);
  context.fillStyle = '#d3b56e';
  context.fillRect(59, 16, 5, 5);
  context.restore();
}

export function drawCastaway(context, player, animation) {
  context.save();
  context.translate(Math.round(player.x), Math.round(player.y));
  shadow(context, 3, 3, 16, 6);
  const facing = Math.cos(player.direction) < 0 ? -1 : 1;
  context.scale(facing, 1);
  const stride = player.walking ? Math.sin(player.walkTime) * 4 : 0;
  const bob = player.walking ? Math.abs(Math.sin(player.walkTime)) * 2 : Math.sin(animation * 2) * .4;
  context.translate(0, -bob);
  context.fillStyle = '#343d2e';
  context.fillRect(-10, -10, 8, 11 + stride);
  context.fillRect(3, -10, 8, 11 - stride);
  context.fillStyle = '#b18c53';
  context.fillRect(-11, -1 + stride, 10, 4);
  context.fillRect(3, -1 - stride, 11, 4);
  if (player.cloak) polygon(context, '#8f9572', [[-11, -35], [8, -36], [19, -4], [-19, -5]]);
  context.fillStyle = player.hurt ? '#c5ab80' : '#41695c';
  context.fillRect(-11, -30, 24, 24);
  context.fillStyle = '#6a9380';
  context.fillRect(-10, -29, 8, 18);
  context.fillStyle = '#a98757';
  context.fillRect(-16, -27, 9, 18);
  context.fillStyle = '#d5b57e';
  context.fillRect(-14, -26, 4, 5);
  context.fillStyle = '#b99765';
  context.fillRect(-7, -46, 18, 18);
  context.fillStyle = '#e9c793';
  context.fillRect(-5, -43, 16, 11);
  context.fillStyle = '#3c4b37';
  context.fillRect(-9, -48, 20, 8);
  context.fillRect(-11, -44, 5, 11);
  context.fillStyle = '#758969';
  context.fillRect(-8, -48, 12, 3);
  context.fillStyle = '#253d32';
  context.fillRect(6, -40, 3, 3);
  context.fillStyle = '#cb794c';
  context.fillRect(-9, -31, 23, 5);
  polygon(context, '#df9759', [[-9, -29], [-20, -25], [-25, -19], [-12, -21], [-3, -27]]);
  context.fillStyle = '#8d6e43';
  context.fillRect(-11, -10, 25, 4);
  context.fillStyle = '#e3bd73';
  context.fillRect(2, -10, 4, 4);
  const arm = player.swing > 0 ? 8 + Math.sin(player.swing * Math.PI) * 9 : 0;
  context.fillStyle = '#668b70';
  context.fillRect(9, -28, 8 + arm, 9);
  context.fillStyle = '#e0bd88';
  context.fillRect(13 + arm, -24, 6, 7);
  if (player.spear) {
    context.save();
    context.translate(16 + arm, -20);
    context.rotate(Math.atan2(Math.sin(player.direction), Math.cos(player.direction) * facing));
    context.fillStyle = '#c09d60';
    context.fillRect(-14, -2, 59, 3);
    polygon(context, '#c7ceb2', [[42, -6], [56, -2], [42, 4], [36, 0]]);
    context.fillStyle = '#637d6b';
    context.fillRect(40, 0, 11, 2);
    context.restore();
  } else if (player.swing > 0) {
    context.strokeStyle = '#e3cc8c88';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(8, -20, 35, -1, 1);
    context.stroke();
  }
  if (player.torch && player.torchFuel > 0) {
    context.fillStyle = '#927342';
    context.fillRect(-17, -32, 4, 22);
    const flicker = Math.sin(animation * 17) * 3;
    polygon(context, '#e88e46', [[-21, -34], [-20, -44], [-15, -51 - flicker], [-13, -44], [-9, -48], [-8, -36], [-13, -30]]);
    polygon(context, '#fbe0a0', [[-17, -35], [-15, -45], [-12, -38], [-14, -32]]);
  }
  context.restore();
}

export function drawEmberWolf(context, wolf, animation) {
  context.save();
  context.translate(Math.round(wolf.x), Math.round(wolf.y));
  shadow(context, 1, 1, 24, 7);
  const flip = Math.cos(wolf.direction) < 0 ? -1 : 1;
  context.scale(flip, 1);
  const stride = Math.sin(wolf.walkTime) * 4;
  const fur = wolf.hit ? '#b09c79' : '#3c4d45';
  context.fillStyle = '#263c35';
  context.fillRect(-14, -10, 5, 12 + stride);
  context.fillRect(9, -10, 5, 12 - stride);
  polygon(context, fur, [[-23, -14], [-17, -25], [4, -27], [14, -22], [23, -18], [21, -8], [5, -7], [-9, -8], [-17, -5]]);
  polygon(context, '#697b65', [[-21, -17], [-15, -26], [-3, -29], [8, -26], [15, -21], [3, -19], [-6, -20]]);
  polygon(context, '#9b9a72', [[-17, -24], [-7, -29], [4, -27], [7, -24], [-4, -25], [-10, -21]]);
  polygon(context, '#34483f', [[12, -24], [12, -39], [20, -32], [24, -40], [29, -26], [35, -22], [35, -15], [24, -11], [14, -16]]);
  polygon(context, '#778671', [[14, -28], [15, -36], [20, -29], [24, -36], [27, -25], [33, -22], [22, -22]]);
  polygon(context, '#c0b98c', [[25, -21], [36, -20], [36, -15], [25, -14], [21, -17]]);
  context.fillStyle = '#1d322e';
  context.fillRect(33, -22, 5, 5);
  context.fillStyle = '#f0b365';
  context.fillRect(25, -27, 4, 3);
  polygon(context, '#344b3f', [[-18, -20], [-31, -28], [-37, -22], [-29, -10], [-20, -8]]);
  polygon(context, '#7c8b6e', [[-30, -27], [-37, -22], [-31, -17], [-27, -20]]);
  context.fillStyle = '#d3864e';
  context.fillRect(-10, -24, 8, 2);
  context.fillRect(-4, -20, 6, 2);
  context.fillRect(4, -24, 5, 2);
  if (wolf.fleeing) {
    context.fillStyle = '#dfb574';
    context.fillRect(16, -48, 2, 5);
    context.fillRect(16, -41, 2, 2);
  }
  context.restore();
}
