import { BoyPose, pixelLine } from './boy-pose.js';

const MOUNT_TIME = 400;
const CYCLE = 1800;

export function findSandboxTarget(location, player) {
  for (const prop of location.props ?? []) {
    if (prop.kind === 'sandbox' && Math.hypot(player.x - prop.x - 19, player.y - prop.y + 17) <= 31) {
      return { prop, label: 'E · Играть в песочнице' };
    }
  }
  return null;
}

function hideScoop(scene, sprite) {
  const key = 'yard-sand-playing';
  if (!scene.textures.exists(key)) {
    const source = sprite.texture.getSourceImage();
    const texture = scene.textures.createCanvas(key, source.width, source.height);
    const ctx = texture.getContext();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);
    ctx.drawImage(source, 44, 39, 12, 13, 54, 43, 14, 14);
    texture.refresh();
  }
  sprite.setTexture(key);
}

export class SandboxPlay {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.tools = scene.add.graphics().setDepth(target.prop.y + 1.1);
    this.sand = scene.add.graphics().setDepth(target.prop.y + 0.5);
    this.sprite = scene.children.getByName(target.prop.id);
    this.phase = 'mount';
    this.elapsed = 0;
    this.playTime = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop } = this.target;
    let x = prop.x + 7;
    let y = prop.y - 18;
    let play = 1;
    if (this.phase !== 'play') {
      const t = Math.min(1, this.elapsed / MOUNT_TIME);
      play = this.phase === 'mount' ? t : 1 - t;
      x = this.exit.x + (x - this.exit.x) * play;
      y = this.exit.y - 6 + (y - this.exit.y + 6) * play - Math.sin(Math.PI * play) * 5;
    }
    const t = this.playTime % CYCLE / CYCLE;
    const digging = (1 + Math.cos(t * Math.PI * 4)) / 2;
    const footY = y + 6 - 1.2 * play;
    y += digging * 2 * play;
    const lean = (2 + digging * 2) * play;
    const hands = [{ x: x + lean - 4, y: y - play }, { x: x + 5 + (2 + digging * 3) * play, y: y + (-5 + digging * 5) * play }];
    const rig = this.pose.draw({ x, y, lean, hands, facing: 'right', depth: prop.y + 1,
      feet: [{ x: x - 2 - play, y: footY }, { x: x + 2 + play, y: footY }] });
    this.scene.player.body.reset(x, footY);
    const g = this.tools.clear();
    const sand = this.sand.clear();
    if (this.phase === 'mount') return;
    const hand = rig.hands[1];
    const tip = { x: hand.x + 5 + digging * 2, y: hand.y + 5 + digging * 3 };
    pixelLine(g, hand, tip, 0xbe7444, 2);
    g.fillStyle(0xa74d30).fillRect(Math.round(tip.x - 2), Math.round(tip.y - 1), 5, 4);
    g.fillStyle(0xe7af62).fillRect(Math.round(tip.x - 1), Math.round(tip.y), 3, 2);
    const patties = Math.floor(this.playTime / CYCLE) % 4;
    for (let i = 0; i < patties; i += 1) {
      const px = prop.x + 16 + i * 6;
      const py = prop.y - 13 + i % 2 * 4;
      sand.fillStyle(0xb57d46).fillRect(px - 3, py - 2, 6, 3);
      sand.fillStyle(0xe2b87a).fillRect(px - 2, py - 5, 4, 4);
      sand.fillStyle(0xf1cf8d).fillRect(px - 1, py - 5, 2, 1);
    }
    if (t > 0.3 && t < 0.8) {
      sand.fillStyle(0xe2b87a).fillRect(Math.round(tip.x - 1), Math.round(tip.y - 2), 3, 2);
    }
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'mount' && this.elapsed >= MOUNT_TIME) {
      this.phase = 'play';
      this.elapsed = 0;
      hideScoop(this.scene, this.sprite);
      this.scene.ui.showInteraction('E · Выйти из песочницы');
    } else if (this.phase === 'play') {
      this.playTime += delta;
      if (input.interact) {
        this.phase = 'leave';
        this.elapsed = 0;
        this.scene.ui.showInteraction('');
      }
    } else if (this.phase === 'leave' && this.elapsed >= MOUNT_TIME) return true;
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'sandbox', phase: this.phase, id: this.target.prop.id, playTime: this.playTime, patties: Math.floor(this.playTime / CYCLE) % 4 };
  }

  destroy() {
    this.sprite.setTexture('yard-sand');
    this.pose.destroy();
    this.tools.destroy();
    this.sand.destroy();
  }
}
