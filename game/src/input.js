// Keyboard and mouse input: two players on one keyboard, plus mouse clicks on
// the title and match-end buttons. Keys are read as held state with
// edge-triggered attacks; the loop consumes each frame's edges once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** Player 1: A/D move, W jump, S block, F jab, G kick, H heavy, T special. */
const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', heavy: 'KeyH', special: 'KeyT',
};

/** Player 2: arrows move/jump/block, J jab, K kick, L heavy, U special. */
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyJ', kick: 'KeyK', heavy: 'KeyL', special: 'KeyU',
};

const PREVENTED = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
]);

export function createInput(canvas, toLogical) {
  const down = new Set();
  const hit = new Set();
  const clicks = [];

  function onKeyDown(event) {
    if (PREVENTED.has(event.code)) event.preventDefault();
    if (!event.repeat) hit.add(event.code);
    down.add(event.code);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onBlur() {
    down.clear();
    hit.clear();
  }
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push(toLogical(event.clientX - rect.left, event.clientY - rect.top));
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  function playerState(keys) {
    return {
      left: down.has(keys.left),
      right: down.has(keys.right),
      jump: hit.has(keys.jump),
      block: down.has(keys.block),
      jab: hit.has(keys.jab),
      kick: hit.has(keys.kick),
      heavy: hit.has(keys.heavy),
      special: hit.has(keys.special),
    };
  }

  return {
    /** Held + edge state for both players; clears only the players' edges. */
    takePlayers() {
      const state = { p1: playerState(P1_KEYS), p2: playerState(P2_KEYS) };
      for (const code of [...Object.values(P1_KEYS), ...Object.values(P2_KEYS)]) hit.delete(code);
      return state;
    },
    /** Global edge actions (confirm / pause / mute); clears only those edges. */
    takeActions() {
      let actions = 0;
      if (hit.has('Enter') || hit.has('Space')) actions |= ACTION_CONFIRM;
      if (hit.has('KeyP') || hit.has('Escape')) actions |= ACTION_PAUSE;
      if (hit.has('KeyM')) actions |= ACTION_MUTE;
      for (const code of ['Enter', 'Space', 'KeyP', 'Escape', 'KeyM']) hit.delete(code);
      return actions;
    },
    /** Mouse clicks since the last call, in logical 1280x720 coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** True while the named key is held (for menus that read raw keys). */
    isDown(code) {
      return down.has(code);
    },
  };
}
