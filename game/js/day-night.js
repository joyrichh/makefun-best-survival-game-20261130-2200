import { clamp } from './math.js';

export const CYCLE_SECONDS = 96;
export const DAY_END = 56;
export const NIGHT_START = 64;
export const NIGHT_END = 92;

export function timeOfDay(state) {
  const cycle = state.elapsed % CYCLE_SECONDS;
  const day = Math.floor(state.elapsed / CYCLE_SECONDS) + 1;
  const phase = cycle < DAY_END ? 'day' : cycle < NIGHT_START ? 'dusk' : cycle < NIGHT_END ? 'night' : 'dawn';
  let darkness = 0;
  if (phase === 'dusk') darkness = ((cycle - DAY_END) / 8) * .82;
  if (phase === 'night') darkness = .82;
  if (phase === 'dawn') darkness = (1 - (cycle - NIGHT_END) / 4) * .82;
  const untilChange = phase === 'day' ? DAY_END - cycle : phase === 'dusk' ? NIGHT_START - cycle : phase === 'night' ? NIGHT_END - cycle : CYCLE_SECONDS - cycle;
  const ash = (day >= 2 && cycle > 26 && cycle < 87) || (phase === 'night' && day === 1);
  return { cycle, day, phase, darkness: clamp(darkness, 0, .86), untilChange, ash, cold: phase === 'night' || phase === 'dawn' };
}

export function advanceDayNight(state, elapsed, notify) {
  const previous = timeOfDay(state);
  state.elapsed += elapsed;
  const current = timeOfDay(state);
  if (current.phase === 'dusk' && previous.phase === 'day') notify('The light is fading. Make a fire. Make a plan.', 'warning');
  if (current.phase === 'night' && previous.phase !== 'night') {
    notify('The ember-wolves are hunting. Stay in the light.', 'warning');
    state.nightSpawned = false;
  }
  if (current.day !== previous.day) {
    state.nightsSurvived = current.day - 1;
    if (state.progress.torchCrafted && state.progress.torchUsedThisNight) state.progress.torchNight = true;
    state.progress.torchUsedThisNight = false;
    state.nightSpawned = false;
    state.score += 150;
    notify(`Dawn. Night ${state.nightsSurvived} survived. The island yields, a little.`);
  }
  return current;
}
