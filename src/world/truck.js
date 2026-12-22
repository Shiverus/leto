export function findTruckDoor(location, player) {
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'truck') continue;
    const door = prop.door;
    const dx = player.x - prop.x;
    const dy = player.y - prop.y;
    if (dx >= door.left && dx <= door.right && dy >= door.top && dy <= door.bottom) return prop;
  }
  return undefined;
}

export function truckSeat(prop) {
  return { x: prop.x + prop.seat.x, y: prop.y + prop.seat.y };
}
