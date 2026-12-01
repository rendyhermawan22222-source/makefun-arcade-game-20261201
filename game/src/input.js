// Keyboard + mouse input. Movement is a held direction vector; dash, surge,
// confirm and pause are edges. The mouse steers nothing — it only dashes —
// because this is a desktop keyboard-and-mouse arcade game.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_DASH = 'dash';
export const ACTION_SURGE = 'surge';
export const ACTION_MUTE = 'mute';

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: ACTION_DASH, ShiftLeft: ACTION_DASH, ShiftRight: ACTION_DASH,
  KeyF: ACTION_SURGE,
  Enter: ACTION_CONFIRM, KeyR: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
};

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false };
  const edges = new Set();
  let pointer = { x: 0, y: 0, inside: false };

  function onKey(event) {
    const action = KEYS[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (held[action] !== undefined) held[action] = event.type === 'keydown';
    if (event.type === 'keydown' && !event.repeat) edges.add(action);
  }

  function onPointer(event) {
    const rect = target.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * (target.width / rect.width),
      y: (event.clientY - rect.top) * (target.height / rect.height),
      inside: true,
    };
    if (event.type === 'pointerdown') edges.add(ACTION_DASH);
  }

  target.tabIndex = 0;
  target.addEventListener('keydown', onKey);
  target.addEventListener('keyup', onKey);
  target.addEventListener('pointermove', onPointer);
  target.addEventListener('pointerdown', onPointer);
  target.addEventListener('pointerleave', () => { pointer.inside = false; });

  return {
    held,
    pointer,
    /** The held move direction, normalised, or (0, 0) when nothing is held. */
    move() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
    },
    /** True once for each key press since the last call; consuming clears it. */
    pressed(action) {
      if (!edges.has(action)) return false;
      edges.delete(action);
      return true;
    },
    clear() {
      edges.clear();
    },
  };
}
