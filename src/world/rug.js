import { INTERACTION_DISTANCE } from './locations.js';

export const SHOVEL_HITS_TO_CLEAN = 15;
export const RUG_TOOLS = {
  stick: { opacity: 0.5, reactionMin: 5, reactionMax: 8 },
  spade: { opacity: 0.8, reactionMin: 3, reactionMax: 6 },
};

export function rugReactionInterval(tool, random = Math.random) {
  const { reactionMin, reactionMax } = RUG_TOOLS[tool];
  return reactionMin + Math.floor(random() * (reactionMax - reactionMin + 1));
}

export class YardRug {
  constructor(scene, prop, progress) {
    this.scene = scene;
    this.prop = prop;
    this.progress = progress;
    this.sprite = scene.children.getByName(prop.id);
    this.elapsed = 0;
    this.jolt = 0;
    if (this.clean) this.showCleanRug();
  }

  get clean() {
    return this.progress.spadeHits >= SHOVEL_HITS_TO_CLEAN;
  }

  target(player) {
    const { prop } = this;
    const dx = Math.max(0, Math.abs(player.x - prop.x) - 34);
    const dy = player.y - prop.y;
    if (this.clean || dy < 0 || Math.hypot(dx, dy) > INTERACTION_DISTANCE) return null;
    const x = Math.min(prop.x + 25, Math.max(prop.x - 25, player.x));
    return { prop, stance: { x, y: prop.y + 11 }, label: 'E · Выбить ковёр' };
  }

  hit(tool) {
    this.jolt = 170;
    if (tool !== 'spade' || this.clean) return;
    this.progress.spadeHits += 1;
    if (this.clean) this.showCleanRug();
  }

  showCleanRug() {
    this.jolt = 0;
    this.sprite.setTexture('yard-rug-clean');
    this.shine = this.scene.add.graphics().setDepth(this.prop.y + 0.2).setVisible(false);
  }

  advance(delta) {
    if (this.jolt > 0 && !this.clean) {
      this.jolt = Math.max(0, this.jolt - delta);
      const key = this.jolt > 100 ? 'yard-rug-hit-in' : this.jolt > 35 ? 'yard-rug-hit-out' : 'yard-rug';
      if (this.sprite.texture.key !== key) this.sprite.setTexture(key);
    }
    if (!this.shine) return;
    this.elapsed += delta;
    const period = 2800;
    const time = this.elapsed % period - 1800;
    const visible = time >= 0 && time < 560;
    this.shine.setVisible(visible);
    if (!visible) return;
    const spots = [[-20, -47], [17, -30], [2, -53], [-12, -23]];
    const [dx, dy] = spots[Math.floor(this.elapsed / period) % spots.length];
    const pulse = Math.sin(Math.PI * time / 560);
    const size = Math.round(1 + 3 * pulse);
    const x = this.prop.x + dx;
    const y = this.prop.y + dy;
    this.shine.clear().fillStyle(0xffdda4, pulse)
      .fillRect(x - size, y, 2 * size + 1, 1).fillRect(x, y - size, 1, 2 * size + 1)
      .fillStyle(0xfff4cc, pulse).fillRect(x, y, 1, 1);
  }

  snapshot() {
    return { clean: this.clean, spadeHits: this.progress.spadeHits,
      texture: this.sprite.texture.key, shining: Boolean(this.shine?.visible) };
  }
}
