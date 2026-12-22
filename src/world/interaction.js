import { activeSolids, isNettleCut } from './locations.js';

export const FACING_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

// The centre of the player's foot collision body is a few pixels above the
// feet anchor. A horizontal ray at this height also works when touching a bush.
export function facingDistance(player, direction, rect) {
  const { x, y, width, height } = rect;
  const originX = player.x;
  const originY = player.y - 3.5;
  const facing = FACING_VECTORS[direction];
  if (!facing) return Infinity;
  if (facing.x !== 0) {
    if (originY < y || originY > y + height) return Infinity;
    if (facing.x < 0 && originX >= x) return Math.max(0, originX - x - width);
    if (facing.x > 0 && originX <= x + width) return Math.max(0, x - originX);
  } else {
    if (originX < x || originX > x + width) return Infinity;
    if (facing.y < 0 && originY >= y) return Math.max(0, originY - y - height);
    if (facing.y > 0 && originY <= y + height) return Math.max(0, y - originY);
  }
  return Infinity;
}

const STICK_REACH = 20;

export function findNettleTarget(location, player, direction, equipped) {
  if (!equipped) return undefined;
  const eligible = new Map((location.props ?? [])
    .filter((prop) => prop.cuttable && !isNettleCut(prop.id))
    .map((prop) => [prop.id, prop]));
  if (eligible.size === 0) return undefined;

  let nearest;
  let nearestDistance = Infinity;
  for (const solid of activeSolids(location)) {
    const distance = facingDistance(player, direction, solid);
    if (distance > STICK_REACH) continue;
    const nettle = eligible.get(solid.id);
    // At a shared edge a fixed obstacle takes precedence over a nettle.
    if (distance < nearestDistance || (distance === nearestDistance && !nettle)) {
      nearest = nettle;
      nearestDistance = distance;
    }
  }
  return nearest;
}
