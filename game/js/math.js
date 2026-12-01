export const TAU = Math.PI * 2;
export const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
export const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);

export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashPoint(horizontal, vertical) {
  const value = Math.sin(horizontal * 127.1 + vertical * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function moveTowards(entity, target, amount) {
  const length = distance(entity, target);
  if (length < .001) return;
  entity.x += ((target.x - entity.x) / length) * Math.min(amount, length);
  entity.y += ((target.y - entity.y) / length) * Math.min(amount, length);
}
