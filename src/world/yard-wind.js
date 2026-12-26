const profiles = {
  tree: { bend: 4, anchor: 0.74 },
  shrub: { bend: 3, anchor: 0.9 },
  flowers: { bend: 2, anchor: 0.72 },
  garden: { bend: 2, anchor: 0.8 },
  laundry: { bend: 3 },
};
const cloth = [[6, 12, 19, 23], [30, 15, 19, 24], [55, 12, 19, 23], [80, 15, 19, 24]];

function profileFor(prop) {
  if (prop.kind === 'tree' || prop.kind === 'laundry') return prop.kind;
  if (prop.texture.startsWith('flowers-')) return 'flowers';
  if (prop.texture === 'flower-garden') return 'garden';
  if (prop.cuttable || /^(hedge|lilac|cherry|wild-shrub)-/.test(prop.texture)) return 'shrub';
  return null;
}

function drawBentFrame(ctx, frame, profile, index, left) {
  const { cutX, cutY, cutWidth: width, cutHeight: height } = frame;
  const source = frame.texture.getSourceImage();
  const { bend, anchor } = profiles[profile];
  if (profile === 'laundry') {
    ctx.drawImage(source, cutX, cutY, width, height, left, 0, width, height);
    for (const [piece, [x, y, w, h]] of cloth.entries()) {
      ctx.clearRect(left + x, y, w, h);
      for (let row = 0; row < h; row += 1) {
        // The pinned edge holds still while the free hems catch the breeze.
        const swing = index * bend / 3 + Math.abs(index) * (piece % 2 - 0.5) / 2;
        const shift = Math.round(swing * (row / (h - 1)) ** 1.6);
        ctx.drawImage(source, cutX + x, cutY + y + row, w, 1, left + x + shift, y + row, w, 1);
      }
    }
    return;
  }
  for (let row = 0; row < height; row += 1) {
    const weight = Math.max(0, 1 - row / (height * anchor)) ** 1.5;
    const shift = Math.round(index * bend / 3 * weight);
    ctx.drawImage(source, cutX, cutY + row, width, 1, left + shift, row, width, 1);
  }
}

export function windSheet(scene, key, width, height, steps, draw) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, width * (2 * steps + 1), height);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let index = -steps; index <= steps; index += 1) {
    const left = (index + steps) * width;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, width, height);
    ctx.clip();
    draw(ctx, index, left);
    ctx.restore();
    texture.add(String(index), 0, left, 0, width, height);
  }
  texture.refresh();
  return key;
}

export class YardWind {
  constructor(scene) {
    this.scene = scene;
    this.entries = new Map();
    this.elapsed = 0;
  }

  addProp(prop, sprite) {
    const profile = profileFor(prop);
    if (!profile) return;
    const frame = sprite.frame;
    const steps = 3;
    const key = windSheet(this.scene, `wind-${profile}-${sprite.texture.key}-${frame.name}`,
      frame.cutWidth, frame.cutHeight, steps, (ctx, index, left) => drawBentFrame(ctx, frame, profile, index, left));
    this.add(prop.id, sprite, key, steps, prop.x, prop.y);
    this.entries.get(prop.id).sourceFrame = frame.name;
  }

  add(id, sprite, key, steps, x, y) {
    sprite.setTexture(key, '0');
    this.entries.set(id, { sprite, steps, phase: x * 0.013 + y * 0.008 });
  }

  advance(delta, camera) {
    this.elapsed += delta;
    const t = this.elapsed / 1000;
    for (const { sprite, steps, phase } of this.entries.values()) {
      const margin = 24;
      if (sprite.x > camera.scrollX + camera.width + margin || sprite.y > camera.scrollY + camera.height + margin
        || sprite.x + sprite.displayWidth < camera.scrollX - margin || sprite.y + sprite.displayHeight < camera.scrollY - margin) continue;
      const breeze = 0.67 * Math.sin(t * 1.75 - phase) + 0.33 * Math.sin(t * 0.83 - phase * 0.68);
      const strength = steps === 1 ? 1.8 : steps;
      const frame = String(Math.max(-steps, Math.min(steps, Math.round(strength * breeze))));
      if (sprite.frame.name !== frame) sprite.setFrame(frame);
    }
  }
}
