// Keyboard and mouse input for Maze Lantern.
//
// The game reads edges, not held state: each frame it asks what was
// pressed since the last frame, so a held key never queues a dozen moves
// and a tap never gets lost. Mouse clicks set a waypoint the player walks
// toward on their own (path found by the maze's BFS).

export function createInput(canvas) {
  const pressed = new Set();
  const queued = [];
  const clicks = [];

  const keyMap = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    KeyW: 'up',
    KeyS: 'down',
    KeyA: 'left',
    KeyD: 'right',
    Enter: 'confirm',
    Space: 'confirm',
    KeyR: 'restart',
    KeyM: 'mute',
    Escape: 'pause',
    KeyP: 'pause',
  };

  function onKeyDown(event) {
    const action = keyMap[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (!pressed.has(action)) queued.push(action);
    pressed.add(action);
  }

  function onKeyUp(event) {
    const action = keyMap[event.code];
    if (action !== undefined) pressed.delete(action);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    // Actions pressed since the last drain, in order, each once.
    drainActions() {
      const out = queued.splice(0, queued.length);
      return out;
    },
    // Click points (canvas pixels) since the last drain.
    drainClicks() {
      return clicks.splice(0, clicks.length);
    },
    // Is a direction held right now (for smooth repeat while held)?
    held(action) {
      return pressed.has(action);
    },
  };
}
