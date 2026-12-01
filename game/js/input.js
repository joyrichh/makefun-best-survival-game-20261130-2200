export function createIslandInput(canvas, actions) {
  const input = { keys: new Set(), pointer: { x: 0, y: 0, active: false }, screenPointer: { x: 450, y: 365 }, held: false };
  const blockedKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  window.addEventListener('keydown', event => {
    if (blockedKeys.has(event.code)) event.preventDefault();
    input.keys.add(event.code);
    if (event.repeat) return;
    actions.key(event.code);
  });
  window.addEventListener('keyup', event => input.keys.delete(event.code));
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.held = false;
    actions.blur();
  });
  canvas.addEventListener('pointermove', event => {
    const rectangle = canvas.getBoundingClientRect();
    input.screenPointer.x = (event.clientX - rectangle.left) / rectangle.width * 1200;
    input.screenPointer.y = (event.clientY - rectangle.top) / rectangle.height * 750;
    input.pointer.active = true;
    actions.point(input);
  });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const rectangle = canvas.getBoundingClientRect();
    input.screenPointer.x = (event.clientX - rectangle.left) / rectangle.width * 1200;
    input.screenPointer.y = (event.clientY - rectangle.top) / rectangle.height * 750;
    input.pointer.active = true;
    input.held = true;
    actions.point(input);
    actions.click(input);
  });
  window.addEventListener('pointerup', () => { input.held = false; });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  return input;
}
