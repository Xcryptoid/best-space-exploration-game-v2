// Keyboard and mouse, read once a frame. Keys are tracked by their code so the
// layout does not matter; the mouse aims the mining laser and its left button
// fires it, so the game plays with keyboard and mouse together.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;

const CONFIRM_KEYS = new Set(['Enter', 'Space', 'NumpadEnter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const INTERACT_KEYS = new Set(['KeyE']);

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let mousePressed = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    if (CONFIRM_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    if (event.button !== 0) return;
    mouseDown = true;
    mousePressed = true;
    onMouseMove(event);
  }
  function onMouseUp(event) {
    if (event.button === 0) mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** -1, 0 or 1: which way the ship turns this frame. */
    rotate() {
      const left = down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0;
      const right = down.has('KeyD') || down.has('ArrowRight') ? 1 : 0;
      return right - left;
    },
    /** True while the thrust key is held. */
    thrusting() {
      return down.has('KeyW') || down.has('ArrowUp');
    },
    /** True while the brake key is held. */
    braking() {
      return down.has('KeyS') || down.has('ArrowDown');
    },
    /** True while the mining laser is held (Space or the left mouse button). */
    mining() {
      return down.has('Space') || mouseDown;
    },
    /** The mouse position in canvas pixels, for aiming the laser. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** One-shot actions pressed since the last call; reading them clears them. */
    takeActions() {
      let actions = 0;
      for (const code of pressed) {
        if (CONFIRM_KEYS.has(code)) actions |= ACTION_CONFIRM;
        else if (PAUSE_KEYS.has(code)) actions |= ACTION_PAUSE;
        else if (INTERACT_KEYS.has(code)) actions |= ACTION_INTERACT;
      }
      pressed.clear();
      if (mousePressed) {
        actions |= ACTION_CONFIRM;
        mousePressed = false;
      }
      return actions;
    },
  };
}
