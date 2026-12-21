const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE',
]);

export function createGameInput(isEnabled) {
  const pressed = new Set();
  let interaction = false;

  function reset() {
    pressed.clear();
    interaction = false;
  }

  window.addEventListener('keydown', (event) => {
    if (!isEnabled() || !GAME_KEYS.has(event.code) || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.code === 'KeyE' && !event.repeat && !pressed.has(event.code)) {
      interaction = true;
    }
    pressed.add(event.code);
  });

  window.addEventListener('keyup', (event) => pressed.delete(event.code));
  window.addEventListener('blur', reset);

  return {
    reset,
    movement() {
      return {
        horizontal: Number(pressed.has('KeyD') || pressed.has('ArrowRight'))
          - Number(pressed.has('KeyA') || pressed.has('ArrowLeft')),
        vertical: Number(pressed.has('KeyS') || pressed.has('ArrowDown'))
          - Number(pressed.has('KeyW') || pressed.has('ArrowUp')),
      };
    },
    takeInteraction() {
      const requested = interaction;
      interaction = false;
      return requested;
    },
  };
}
