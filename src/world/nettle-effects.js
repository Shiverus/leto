import { nettleScale, nettleStage } from './nettle-cutting.js';

export function updateNettleArt(prop, { sprite, shadow }) {
  const stage = nettleStage(prop.id);
  if (stage > 0) sprite.setTexture(`yard-${prop.texture}-cut`, stage - 1);
  shadow.setScale(nettleScale(prop.id));
}

export function createLeafBurst(scene, prop, scale = 1) {
  const graphics = scene.add.graphics().setDepth(prop.y + 2);
  const leaves = Array.from({ length: Math.round(10 + 12 * scale) }, (_, index) => {
    const angle = index * 2.39996;
    const speed = 30 + (index % 5) * 12;
    return {
      x: prop.x + (index % 5 - 2) * 3 * scale,
      y: prop.y - (18 + (index % 3) * 4) * scale,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.65,
      lift: 12 + (index % 4) * 4,
      life: 420 + (index % 5) * 58,
      color: [0x557c34, 0x82a74a, 0x3e662c, 0xa5be60][index % 4],
    };
  });
  return { graphics, leaves, elapsed: 0 };
}

export function advanceLeafBurst(burst, delta) {
  burst.elapsed += delta;
  burst.graphics.clear();
  let remaining = false;
  for (const leaf of burst.leaves) {
    const t = burst.elapsed / leaf.life;
    if (t >= 1) continue;
    remaining = true;
    const seconds = burst.elapsed / 1000;
    const x = Math.round(leaf.x + leaf.vx * seconds);
    const y = Math.round(leaf.y + leaf.vy * seconds - Math.sin(Math.PI * t) * leaf.lift);
    const alpha = Math.min(1, (1 - t) * 3);
    burst.graphics.fillStyle(leaf.color, alpha).fillRect(x, y, 3, 2);
    burst.graphics.fillStyle(0xc2d47b, alpha * 0.8).fillRect(x + 1, y, 1, 1);
  }
  if (!remaining) burst.graphics.destroy();
  return remaining;
}
