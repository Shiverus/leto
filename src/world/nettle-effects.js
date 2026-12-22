export function drawCutNettlePatch(scene, prop) {
  const [width, height] = prop.footprint;
  const x = Math.round(prop.x);
  const y = Math.round(prop.y - height / 2);
  const patch = scene.add.graphics().setDepth(0.6).setName(`nettle-patch-${prop.id}`);
  patch.fillStyle(0x344b29, 0.78).fillEllipse(x, y, width, height);
  patch.fillStyle(0x455c32, 0.8).fillEllipse(x - 2, y - 1, width * 0.74, height * 0.8);
  for (let i = 0; i < 16; i += 1) {
    const angle = i * 2.39996;
    const radius = 0.3 + (i % 4) * 0.16;
    const px = Math.round(x + Math.cos(angle) * width / 2 * radius);
    const py = Math.round(y + Math.sin(angle) * height / 2 * radius);
    patch.fillStyle(i % 3 === 0 ? 0x718648 : 0x293d25, 0.85).fillRect(px, py, 2, 1);
  }
  return patch;
}

export function createLeafBurst(scene, prop) {
  const graphics = scene.add.graphics().setDepth(prop.y + 2);
  const leaves = Array.from({ length: 22 }, (_, index) => {
    const angle = index * 2.39996;
    const speed = 30 + (index % 5) * 12;
    return {
      x: prop.x + (index % 5 - 2) * 3,
      y: prop.y - 18 - (index % 3) * 4,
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
