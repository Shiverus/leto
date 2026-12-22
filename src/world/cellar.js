// Screen-space walkable surface of the cellar, measured from its sprite.
// The western end joins the ground; the other edges are raised walls.
const WEST = 1167;
const ROOF_START = 1237;
const EAST = 1325;
const BASE_Y = 830;
const ROOF_Y = 775;

function surface(x) {
  const rise = Math.min(1, Math.max(0, (x - WEST) / (ROOF_START - WEST)));
  const center = BASE_Y + (ROOF_Y - BASE_Y) * rise;
  return { center, halfWidth: 5 + 12 * rise };
}

export function canClimbCellar(player, horizontal) {
  return horizontal > 0 && player.x >= WEST - 3 && player.x <= WEST + 0.5
    && Math.abs(player.y - BASE_Y) <= 5;
}

export function walkCellar(player, velocity, delta) {
  const step = delta / 1000;
  const nextX = player.x + velocity.x * step * 0.75;
  const x = Math.min(EAST, Math.max(WEST, nextX));
  const previous = surface(player.x);
  const next = surface(x);
  const y = Math.min(next.center + next.halfWidth, Math.max(next.center - next.halfWidth,
    player.y + next.center - previous.center + velocity.y * step * 0.65));
  // The ventilation pipe sits at the rear edge of the flat roof.
  const pipe = x > 1249 && x < 1266;
  return { x: nextX < WEST ? WEST - 1 : x, y: pipe ? Math.max(y, 770) : y, exited: nextX < WEST };
}
