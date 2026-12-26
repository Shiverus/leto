const SHOULDERS = { down: [-4, -11], up: [4, -11], left: [-3, -11], right: [3, -11] };
const ANGLES = { down: Math.PI / 2, up: -Math.PI / 2, left: Math.PI, right: 0 };

export const SWING_DURATION = 340;
export const SWING_IMPACT = 210;

function pixelLine(graphics, x1, y1, x2, y2, color, size = 1) {
  const count = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  graphics.fillStyle(color);
  for (let i = 0; i <= count; i += 1) {
    const x = Math.round(x1 + (x2 - x1) * i / count);
    const y = Math.round(y1 + (y2 - y1) * i / count);
    graphics.fillRect(x, y, size, size);
  }
}

export function drawStickSwing(graphics, player, direction, elapsed) {
  const [ox, oy] = SHOULDERS[direction];
  const x = Math.round(player.x + ox);
  const y = Math.round(player.y + oy);
  let turn;
  if (elapsed < 80) {
    turn = -0.65 - elapsed / 80;
  } else if (elapsed <= SWING_IMPACT) {
    turn = -1.65 + (elapsed - 80) / (SWING_IMPACT - 80) * 1.65;
  } else {
    const recovery = (elapsed - SWING_IMPACT) / (SWING_DURATION - SWING_IMPACT);
    turn = recovery < 0.45 ? recovery / 0.45 * 0.85 : 0.85 - (recovery - 0.45) / 0.55 * 1.5;
  }
  const angle = ANGLES[direction] + turn;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle) * 0.75;
  const handX = x + dx * 5;
  const handY = y + dy * 5;
  const tipX = handX + dx * 13;
  const tipY = handY + dy * 13;

  graphics.clear();
  graphics.setDepth(player.y + (direction === 'up' ? 0.25 : 1));
  pixelLine(graphics, x, y, handX, handY, 0x6b4431, 3);
  pixelLine(graphics, x, y, handX, handY, 0xe0ae7c, 2);
  pixelLine(graphics, handX, handY, tipX, tipY, 0x493321, 3);
  pixelLine(graphics, handX, handY, tipX, tipY, 0xb48b58, 1);
  pixelLine(graphics, tipX - dx * 4, tipY - dy * 4, tipX + dy * 4, tipY - dx * 4, 0x805e3b, 2);
}
