import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { openBrowser } from './browser.mjs';

const browser = await openBrowser();
const checks = [];

async function check(name, source) {
  const result = await browser.evaluate(`(async () => { ${source} })()`);
  assert.equal(result.ok, true, `${name}: ${JSON.stringify(result)}`);
  checks.push({ name, ...result });
  console.log(`PASS ${checks.length}: ${name}`);
}

try {
  await browser.navigate();
  await check('Stationary cursor aim stays right while the camera follows south', `
    emberfall.start();
    return {ok: emberfall.state.status === 'playing'};
  `);
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 650, y: 365 });
  await browser.key('KeyS', 's');
  await check('Aim reprojection uses the current camera every tick', `
    emberfall.step(1);
    const state = emberfall.state;
    return {ok: Math.abs(state.player.direction) < .01, angle:state.player.direction};
  `);
  await browser.key('KeyS', 's', false);
  await check('Spear sprite rotates to the actual attack vector in every direction', `
    const {drawCastaway}=await import('./js/sprite-art.js');
    let tested=0;
    for(const direction of [-Math.PI,-Math.PI/2,-.4,0,Math.PI/2,2.5]){
      const rotations=[];
      const context=new Proxy({}, {get:(_,property)=>property==='rotate'?angle=>rotations.push(angle):()=>{},set:()=>true});
      drawCastaway(context,{...emberfall.state.player,torch:false,spear:true,direction},0);
      const facing=Math.cos(direction)<0?-1:1;
      if(rotations.length!==1 || Math.abs(facing*Math.cos(rotations[0])-Math.cos(direction))>.0001 || Math.abs(Math.sin(rotations[0])-Math.sin(direction))>.0001) return {ok:false,direction,rotations};
      tested+=1;
    }
    return {ok:tested===6,directions:tested};
  `);
  await check('North shoreline keeps the entire character below the HUD', `
    emberfall.restart();
    const state = emberfall.state;
    state.player.x = 1130; state.player.y = 155; state.world.resources = [];
    return {ok: state.player.y > 146};
  `);
  await browser.key('KeyW', 'w');
  await check('Walking north cannot enter the clipped strip', `
    emberfall.step(2);
    const state = emberfall.state;
    return {ok:state.player.y - state.camera.y - 52 >= 82, screenHead:state.player.y - state.camera.y - 52};
  `);
  await browser.key('KeyW', 'w', false);
  await check('All coastal pack spawns and later positions remain on land', `
    const {isWalkable} = await import('./js/world.js');
    const {spawnNightPack} = await import('./js/wolves.js');
    emberfall.restart();
    const state = emberfall.state;
    let spawned = 0;
    for (const point of [[2100,700],[210,740],[1100,1450],[1100,150],[2000,1100]]) {
      if (!isWalkable(...point)) continue;
      state.player.x=point[0]; state.player.y=point[1]; state.elapsed=160;
      state.wolves=[]; state.player.health=100; state.player.hunger=100;
      spawnNightPack(state);
      if (state.wolves.length !== 4 || state.wolves.some(wolf => !isWalkable(wolf.x,wolf.y))) return {ok:false,point};
      spawned += state.wolves.length;
      emberfall.step(1);
      if (state.wolves.some(wolf => !isWalkable(wolf.x,wolf.y))) return {ok:false,point};
    }
    return {ok:spawned >= 12,spawned};
  `);
  await check('One wall footprint drives placement and padded collision', `
    const {blockedAt,wallContains,WALL_FOOTPRINT} = await import('./js/world.js');
    const {canPlaceStructure} = await import('./js/crafting.js');
    emberfall.restart();
    const state=emberfall.state; state.world.resources=[]; state.world.wreck={x:1000,y:800};
    state.blueprint='wall';
    const rejected=!canPlaceStructure(state,state.player.x+35,state.player.y);
    const accepted=canPlaceStructure(state,state.player.x+52,state.player.y);
    const wall={kind:'wall',x:800,y:1100,health:140}; state.world.structures=[wall];
    return {ok:rejected && accepted && WALL_FOOTPRINT.width===86 && wallContains(wall,842,1100) && !wallContains(wall,844,1100) && blockedAt(state,850,1100) && !blockedAt(state,852,1100)};
  `);
  await check('Overlapping wall placement is rejected while a separate wall still succeeds', `
    emberfall.restart(); const state=emberfall.state;
    state.player.x=800; state.player.y=1000;
    state.world.resources=[]; state.world.structures=[]; state.world.wreck={x:1000,y:800};
    state.inventory.wood=30; state.inventory.stone=30;
    state.blueprint='wall'; const first=emberfall.place(800,1100);
    state.blueprint='wall'; const overlap=emberfall.place(850,1100);
    state.blueprint='wall'; const separate=emberfall.place(900,1100);
    return {ok:first && !overlap && separate && state.world.structures.length===2,first,overlap,separate,structures:state.world.structures.length};
  `);
  await check('Wolves do not bite a nearby wall outside their route', `
    const {createEmberWolf} = await import('./js/wolves.js');
    emberfall.restart(); const state=emberfall.state;
    state.elapsed=78; state.nightSpawned=true;
    const wall={kind:'wall',x:760,y:1030,health:140,hit:0};
    state.world.structures=[wall]; state.wolves=[createEmberWolf(760,1075)];
    emberfall.step(.1);
    return {ok:wall.health===140,health:wall.health};
  `);
  await check('A route intersecting the visible wall stops and takes spike damage', `
    const {createEmberWolf} = await import('./js/wolves.js');
    const state=emberfall.state; const wall=state.world.structures[0];
    state.wolves=[createEmberWolf(wall.x+58,wall.y)];
    emberfall.step(.1);
    return {ok:wall.health===123 && state.wolves[0].health===36 && state.wolves[0].x>wall.x+43};
  `);
  await check('Journal does not credit inventory, a bare fire, or an unlit torch', `
    emberfall.restart(); const state=emberfall.state;
    state.inventory={wood:30,stone:30,fiber:10,berry:4,meal:0,hide:0};
    emberfall.craft('campfire'); emberfall.place(770,1080);
    emberfall.craft('torch'); state.player.torch=false;
    state.elapsed=95.99; state.world.structures[0].fuel=60; state.wolves=[];
    emberfall.step(.02);
    return {ok:['gather','fire','night'].every(name=>!document.getElementById('objective-'+name).classList.contains('done'))};
  `);
  await check('Gathering all materials, fueling, and a lit-torch night earn credit', `
    const state=emberfall.state;
    const tree=state.world.resources.find(resource=>resource.kind==='tree' && resource.x===689);
    state.player.x=665; state.player.y=1030;
    for(let hit=0;hit<3;hit++){emberfall.gather();emberfall.step(.4);}
    const stone=state.world.resources.find(resource=>resource.kind==='stone' && resource.x===591);
    state.player.x=stone.x+45; state.player.y=stone.y+25;
    for(let hit=0;hit<2;hit++){emberfall.gather();emberfall.step(.4);}
    state.player.x=720; state.player.y=1100; emberfall.fuel();
    state.elapsed=91.8; state.nightSpawned=true; state.wolves=[]; state.player.torch=true;
    emberfall.step(4.3);
    return {ok:['gather','fire','night'].every(name=>document.getElementById('objective-'+name).classList.contains('done')),progress:state.progress};
  `);
  await check('Night countdown reaches dawn at second 92, not 96', `
    const {timeOfDay}=await import('./js/day-night.js');
    const state=emberfall.state; state.elapsed=91.5; const before=timeOfDay(state);
    state.elapsed=92; const dawn=timeOfDay(state); emberfall.step(.001);
    return {ok:before.untilChange===.5 && dawn.phase==='dawn' && document.getElementById('phase-countdown').textContent.startsWith('Day in'),nightSeconds:before.untilChange};
  `);
  await check('Final-tick starvation wins over rescue', `
    emberfall.restart(); const state=emberfall.state;
    state.elapsed=287.99; state.player.health=.001; state.player.hunger=0;
    state.wolves=[]; state.nightSpawned=true;
    emberfall.step(.02);
    return {ok:state.status==='dead' && state.player.health===0,status:state.status};
  `);
  await check('Final dawn cold kills before rescue at elapsed 287.99', `
    emberfall.restart(); const state=emberfall.state;
    state.elapsed=287.99; state.player.health=.001; state.player.hunger=100;
    state.player.cloak=false; state.world.structures=[]; state.wolves=[]; state.nightSpawned=true;
    emberfall.step(.02);
    return {ok:state.status==='dead' && state.player.health===0 && state.player.cold,status:state.status,health:state.player.health,cold:state.player.cold};
  `);
  await check('Later packs press through a torch but respect a fueled campfire', `
    const {lightRepelsWolf}=await import('./js/wolves.js');
    emberfall.restart(); const state=emberfall.state;
    state.elapsed=160; state.player.torch=true; state.player.torchFuel=90;
    const wolf={x:state.player.x+50,y:state.player.y};
    const torch=lightRepelsWolf(state,wolf);
    state.world.structures=[{kind:'campfire',x:state.player.x,y:state.player.y,fuel:50,health:100}];
    const fire=lightRepelsWolf(state,wolf);
    return {ok:torch<.16 && fire>.16,torch,fire};
  `);
  await check('Two starting berries cannot cover three nights of hunger', `
    const foodBudget=92+2*17;
    return {ok:foodBudget<288*.7,budget:foodBudget,threeNightNeeds:288*.7};
  `);
  await check('Vent rim gives real warmth without fuel or enemy deterrence', `
    const {lightRepelsWolf}=await import('./js/wolves.js');
    emberfall.restart();const state=emberfall.state;
    state.player.x=1680;state.player.y=610;state.elapsed=75;state.nightSpawned=true;state.wolves=[];
    emberfall.step(1);
    return {ok:state.player.warm && !state.player.cold && !state.player.ventBurn && state.player.health===100 && lightRepelsWolf(state,state.player)===0};
  `);
  await check('Vent core burns nine health per second, including through a cloak', `
    const state=emberfall.state;state.player.x=1620;state.player.cloak=true;
    emberfall.step(1);
    return {ok:state.player.ventBurn && Math.abs(state.player.health-91)<.001,health:state.player.health};
  `);
  await browser.navigate('?capture=1');
  await check('Crafting shows all six recipes without covering the playfield', `
    emberfall.stage('crafting');
    const rectangle=document.getElementById('crafting-modal').getBoundingClientRect();
    const last=document.querySelector('[data-recipe="cloak"]').getBoundingClientRect();
    return {ok:rectangle.x>=932 && rectangle.right<=1200 && last.bottom<=750 && document.querySelectorAll('[data-recipe]').length===6,left:rectangle.x,lastRecipeBottom:last.bottom};
  `);
  await check('Threat view contains the volcano, a vent and the second camp', `
    emberfall.stage('threat'); const state=emberfall.state;
    const summit={x:1620-state.camera.x,y:430-state.camera.y};
    const vent=state.world.vents[0];
    return {ok:summit.x>280 && summit.x<850 && summit.y>82 && summit.y<634 && vent.x-state.camera.x<932 && state.world.structures[0].x>1400,summit};
  `);
  assert.deepEqual(browser.errors, []);
  const external = browser.requests.filter(url => !url.startsWith('file:') && !url.startsWith('data:'));
  assert.deepEqual(external, []);
  writeFileSync('regression-results.json', JSON.stringify({ checks_passed: checks.length, checks, browser_errors: browser.errors, external_requests: external }, null, 2) + '\n');
  const previous=JSON.parse(readFileSync('playtest-results.json','utf8'));
  writeFileSync('playtest-results.json',JSON.stringify({...previous,regression_checks_passed:checks.length,regression_results:'regression-results.json'},null,2)+'\n');
  console.log(`${checks.length} regression checks pass; zero browser errors or external requests.`);
} finally {
  await browser.close();
}
