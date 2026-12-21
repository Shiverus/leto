export const VIEW = Object.freeze({ width: 384, height: 216 });
export const PLAYER_SPEED = 78;
export const INTERACTION_DISTANCE = 26;

export const yard = {
  key: 'yard',
  size: { width: 672, height: 432 },
  spawn: { x: 330, y: 186 },
  solids: [
    { id: 'house', x: 88, y: 35, width: 496, height: 110 },
    { id: 'left-bench', x: 231, y: 159, width: 43, height: 12 },
    { id: 'right-bench', x: 385, y: 159, width: 43, height: 12 },
    { id: 'sandbox', x: 287, y: 259, width: 84, height: 53 },
    { id: 'bars', x: 410, y: 242, width: 62, height: 26 },
    { id: 'tree-west', x: 135, y: 205, width: 13, height: 13 },
    { id: 'tree-east', x: 543, y: 234, width: 13, height: 13 },
    { id: 'tree-south', x: 153, y: 339, width: 13, height: 13 },
    { id: 'tree-corner', x: 573, y: 341, width: 13, height: 13 },
  ],
  trigger: {
    x: 330, y: 150, label: 'E · Войти в подъезд',
    target: 'stairwell', targetSpawn: { x: 191, y: 150 },
  },
};

export const stairwell = {
  key: 'stairwell',
  size: { width: VIEW.width, height: VIEW.height },
  spawn: { x: 191, y: 150 },
  solids: [
    { id: 'back-wall', x: 0, y: 0, width: 384, height: 75 },
    { id: 'west-wall', x: 0, y: 75, width: 105, height: 141 },
    { id: 'east-wall', x: 279, y: 75, width: 105, height: 141 },
    { id: 'stairs', x: 217, y: 75, width: 51, height: 46 },
    { id: 'front-west', x: 105, y: 187, width: 64, height: 29 },
    { id: 'front-east', x: 213, y: 187, width: 66, height: 29 },
    { id: 'threshold', x: 169, y: 200, width: 44, height: 16 },
  ],
  trigger: {
    x: 191, y: 183, label: 'E · Выйти во двор',
    target: 'yard', targetSpawn: { x: 330, y: 174 },
  },
};

export const locations = [yard, stairwell];

export function getMovement(horizontal, vertical, speed = PLAYER_SPEED) {
  const length = Math.hypot(horizontal, vertical) || 1;
  return { x: horizontal * speed / length, y: vertical * speed / length };
}

export function canInteract(player, trigger) {
  return Math.hypot(player.x - trigger.x, player.y - trigger.y) <= INTERACTION_DISTANCE;
}
