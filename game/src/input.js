// input.js — keyboard and mouse for the pilot: arrows fly, A/D is the rudder,
// Shift/Ctrl work the throttle, the mouse steers when dragged, wheel throttles.

export function makeInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0, pitch: 0, roll: 0, wheel: 0 };

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onAction(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!mouse.down) return;
    mouse.roll = Math.max(-1, Math.min(1, (e.clientX - mouse.x) / 150));
    mouse.pitch = Math.max(-1, Math.min(1, (mouse.y - e.clientY) / 130));
  });
  const release = () => { mouse.down = false; mouse.pitch = 0; mouse.roll = 0; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });

  // One frame of pilot intent, merged from keys and mouse.
  return function readControls() {
    const has = (...codes) => codes.some((c) => keys.has(c));
    const pitch = (has('ArrowUp') ? 1 : 0) + (has('ArrowDown') ? -1 : 0) + mouse.pitch;
    const roll = (has('ArrowRight') ? 1 : 0) + (has('ArrowLeft') ? -1 : 0) + mouse.roll;
    const yaw = (has('KeyD') ? 1 : 0) + (has('KeyA') ? -1 : 0);
    let throttleDelta = (has('ShiftLeft', 'ShiftRight', 'Equal') ? 1 : 0)
      + (has('ControlLeft', 'ControlRight', 'Minus') ? -1 : 0);
    if (mouse.wheel !== 0) { throttleDelta += mouse.wheel * 6; mouse.wheel = 0; }
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      yaw,
      throttleDelta,
      brake: has('Space', 'KeyB'),
    };
  };
}
