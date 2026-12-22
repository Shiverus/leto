import { truckSeat } from '../world/truck.js';

function pixelLine(graphics, x1, y1, x2, y2, color) {
  const length = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  graphics.fillStyle(color);
  for (let i = 0; i <= length; i += 1) {
    graphics.fillRect(Math.round(x1 + (x2 - x1) * i / length), Math.round(y1 + (y2 - y1) * i / length), 1, 1);
  }
}

// The driver's seat is on the viewer's right in the original truck sprite.
// Draw the boy and the rotating wheel within that half of the windshield.
export function drawTruckDriver(ride) {
  const { graphics, truck, elapsed } = ride;
  const { x, y } = truckSeat(truck);
  const angle = Math.sin(elapsed / 250) * 0.95;
  ride.steeringAngle = angle;
  graphics.clear().setDepth(truck.y + 0.5);
  graphics.fillStyle(0x263c3e, 0.62).fillRect(x - 11, y - 12, 24, 11);
  graphics.fillStyle(0x753d2e).fillRect(x - 4, y - 7, 9, 6);
  graphics.fillStyle(0xd19a68).fillRect(x - 3, y - 12, 7, 6);
  graphics.fillStyle(0x5a3e2c).fillRect(x - 4, y - 13, 8, 3);
  graphics.fillStyle(0x93633d).fillRect(x - 3, y - 13, 5, 1);
  graphics.fillStyle(0x493624).fillRect(x - 2, y - 10, 1, 1).fillRect(x + 2, y - 10, 1, 1);
  const wheelY = y - 4;
  const radius = 3;
  for (let step = 0; step < 24; step += 1) {
    const phase = step * Math.PI / 12;
    graphics.fillStyle(0x242725).fillRect(Math.round(x + Math.cos(phase) * radius), Math.round(wheelY + Math.sin(phase) * radius), 1, 1);
  }
  for (const offset of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
    pixelLine(graphics, x, wheelY, x + Math.cos(angle + offset) * radius, wheelY + Math.sin(angle + offset) * radius, 0x343a31);
  }
  for (const side of [-1, 1]) {
    const handX = x + Math.cos(angle) * radius * side;
    const handY = wheelY + Math.sin(angle) * radius * side;
    pixelLine(graphics, x + side * 4, y - 6, handX, handY, 0xb98960);
    graphics.fillStyle(0xe5b47f).fillRect(Math.round(handX) - 1, Math.round(handY) - 1, 2, 2);
  }
}
