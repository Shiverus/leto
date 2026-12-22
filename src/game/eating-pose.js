export const EATING_DURATION = 1000;

const FREE_ARM = {
  down: { shoulder: [4, -11], rest: [5, -7], mouth: [1, -14] },
  up: { shoulder: [-4, -11], rest: [-5, -7], mouth: [-5, -15] },
  left: { shoulder: [1, -11], rest: [3, -8], mouth: [-4, -14] },
  right: { shoulder: [-1, -11], rest: [-3, -8], mouth: [4, -14] },
};

function pixelLine(graphics, x1, y1, x2, y2, color, size) {
  const length = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  graphics.fillStyle(color);
  for (let i = 0; i <= length; i += 1) {
    graphics.fillRect(Math.round(x1 + (x2 - x1) * i / length),
      Math.round(y1 + (y2 - y1) * i / length), size, size);
  }
}

export function drawEatingPose(graphics, player, direction, elapsed) {
  const { shoulder, rest, mouth } = FREE_ARM[direction];
  const baseX = Math.round(player.x);
  const baseY = Math.round(player.y);
  const bite = Math.floor(elapsed / 500);
  const phase = (elapsed % 500) / 500;
  const raise = Math.min(1, phase * 4, (1 - phase) * 4);
  const handX = Math.round(baseX + rest[0] + (mouth[0] - rest[0]) * raise);
  const handY = Math.round(baseY + rest[1] + (mouth[1] - rest[1]) * raise);
  graphics.clear().setDepth(player.depth + 0.5);
  pixelLine(graphics, baseX + shoulder[0], baseY + shoulder[1], handX, handY, 0x6b4431, 3);
  pixelLine(graphics, baseX + shoulder[0], baseY + shoulder[1], handX, handY, 0xe1ad7e, 2);
  if (bite === 1 && phase > 0.53) return;
  const breadWidth = bite === 0 && phase < 0.53 ? 5 : 3;
  graphics.fillStyle(0x80532d).fillRect(handX - 2, handY - 2, breadWidth, 3);
  graphics.fillStyle(0xe9c486).fillRect(handX - 2, handY - 3, breadWidth, 2);
  graphics.fillStyle(0xa5513d).fillRect(handX - 1, handY - 1, breadWidth - 1, 1);
  if (phase >= 0.45 && phase < 0.65) {
    const fall = Math.floor((phase - 0.45) * 20);
    graphics.fillStyle(0xe2bc78).fillRect(handX + 3, handY + fall, 1, 1);
  }
}
