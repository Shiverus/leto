import { BoyPose } from './boy-pose.js';

const lerp = (a, b, t) => a + (b - a) * t;
const sides = [-1, 1];

function slideFeet(x, y, seated) {
  return sides.map((side) => ({ x: x + side * 2 + 3.5 * seated, y: y + 6 - (side > 0 ? 3 : 2.5) * seated }));
}

export function findSlideTarget(location, player) {
  let nearest;
  let best = 25;
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'slide') continue;
    for (const [side, offset] of [['ladder', -33], ['slope', 35]]) {
      const x = prop.x + offset;
      const y = prop.y + 7;
      const distance = Math.hypot(player.x - x, player.y - y);
      if (distance < best) {
        nearest = { prop, side, x, y, label: side === 'ladder' ? 'E · Скатиться с горки' : 'E · Забежать на горку' };
        best = distance;
      }
    }
  }
  return nearest;
}

export class SlideRide {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.origin = { ...exit };
    this.pose = new BoyPose(scene);
    this.phase = 'approach';
    this.elapsed = 0;
    this.steps = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop, side } = this.target;
    const ladderX = prop.x - 32;
    const ladderY = prop.y + 7;
    const topX = prop.x - 17;
    const topY = prop.y - 45;
    const slopeX = prop.x + 1;
    const bottomX = prop.x + 35;
    const bottomY = prop.y + 7;
    let x;
    let y;
    let facing = side === 'ladder' ? 'up' : 'left';
    let hands;
    let feet;
    let lean = 0;
    let smile = false;
    if (this.phase === 'approach') {
      const t = Math.min(1, this.elapsed / 280);
      x = lerp(this.origin.x, side === 'ladder' ? ladderX : bottomX, t);
      y = lerp(this.origin.y, side === 'ladder' ? ladderY : bottomY, t) - 6;
      const stride = Math.sin(t * Math.PI * 4) * 3;
      feet = sides.map((s) => ({ x: x + s * 2, y: y + 6 - Math.max(0, stride * s) }));
      hands = [{ x: x - 5, y: y + stride }, { x: x + 5, y: y - stride }];
    } else if (this.phase === 'climb') {
      const t = Math.min(1, this.elapsed / 1200);
      const stride = Math.sin(t * Math.PI * 10);
      x = lerp(ladderX, topX, t);
      y = lerp(ladderY, topY, t) - 6;
      hands = sides.map((s) => ({ x: x + s * 5, y: y - 10 + stride * s * 1.5 }));
      feet = sides.map((s) => ({ x: x + s * 2, y: y + 6 - (1 + stride * s) * 1.6 }));
    } else if (this.phase === 'platform') {
      const t = Math.min(1, this.elapsed / 430);
      x = lerp(topX, slopeX, t);
      y = topY - 6;
      facing = 'right';
      const step = Math.sin(t * Math.PI * 4) * 2.3;
      feet = sides.map((s) => ({ x: x + s * 2 - s * step, y: y + 5 - Math.max(0, step * s) }));
      hands = [{ x: x - 4 + step, y: y }, { x: x + 4 - step, y: y }];
    } else if (this.phase === 'seat') {
      const t = Math.min(1, this.elapsed / 250);
      x = slopeX;
      y = lerp(topY - 6, topY - 1, t);
      facing = 'down';
      lean = -t * 2.6;
      feet = slideFeet(x, y, t);
      hands = sides.map((s) => ({ x: x + lean + s * 5, y: y - t * 10 }));
    } else if (this.phase === 'attempt') {
      const t = Math.min(1, this.elapsed / 870);
      const stride = Math.sin(t * Math.PI * 6);
      this.steps = Math.min(3, Math.floor(t * 3));
      x = lerp(bottomX, bottomX - 17, t);
      y = lerp(bottomY - 6, bottomY - 24, t) - Math.abs(stride) * 2;
      lean = -2;
      feet = sides.map((s) => ({ x: x + s * 2 - stride * s * 2.3, y: y + 5 - Math.max(0, stride * s * 2) }));
      hands = [{ x: x - 5, y: y - 4 - stride * 3 }, { x: x + 4, y: y - 4 + stride * 3 }];
    } else if (this.phase === 'slide' || this.phase === 'slip') {
      const slipping = this.phase === 'slip';
      const t = Math.min(1, this.elapsed / (slipping ? 560 : 820));
      const progress = t ** 1.4;
      x = lerp(slipping ? bottomX - 17 : slopeX, bottomX, progress);
      y = lerp(slipping ? bottomY - 24 : topY - 1, bottomY - 3, progress);
      facing = 'down';
      smile = !slipping;
      lean = -2.6;
      feet = slideFeet(x, y, 1);
      hands = sides.map((s) => ({ x: x + lean + s * 5, y: y - 10 }));
    } else {
      const t = Math.min(1, this.elapsed / 260);
      x = bottomX + t * 3;
      y = bottomY - 3 - t * 3;
      facing = 'down';
      lean = -2.6 * (1 - t);
      feet = slideFeet(x, y, 1 - t);
    }
    this.pose.draw({ x, y, depth: prop.y + 1, facing, hands, feet, lean, smile });
    this.scene.player.body.reset(x, y + 6);
  }

  advance(delta) {
    this.elapsed += delta;
    const ladder = this.target.side === 'ladder';
    const phases = {
      approach: [280, ladder ? 'climb' : 'attempt'],
      climb: [1200, 'platform'],
      platform: [430, 'seat'],
      seat: [250, 'slide'],
      attempt: [870, 'slip'],
      slide: [820, 'land'],
      slip: [560, 'land'],
      land: [260, null],
    };
    const [duration, next] = phases[this.phase];
    if (this.elapsed >= duration) {
      if (this.phase === 'attempt') this.steps = 3;
      if (!next) {
        this.exit.x = this.target.prop.x + 38;
        this.exit.y = this.target.prop.y + 7;
        return true;
      }
      this.phase = next;
      this.elapsed = 0;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'slide', id: this.target.prop.id, side: this.target.side, phase: this.phase, steps: this.steps };
  }

  destroy() {
    this.pose.destroy();
  }
}
