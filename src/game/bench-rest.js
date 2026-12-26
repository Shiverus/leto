import { BoyPose, fixedArms } from './boy-pose.js';

const TRANSITION = 360;
const lerp = (start, end, t) => start + (end - start) * t;

export class BenchRest {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.phase = 'sit-down';
    this.elapsed = 0;
    scene.ui.clearWorldMessage();
    scene.ui.showInteraction('E · Встать');
    this.draw();
  }

  draw() {
    const { prop, seat, side } = this.target;
    let sitting = 1;
    if (this.phase !== 'rest') {
      const t = Math.min(1, this.elapsed / TRANSITION);
      const movement = t * t * (3 - 2 * t);
      sitting = this.phase === 'sit-down' ? movement : this.standFrom * (1 - movement);
    }
    this.sitting = sitting;
    const breath = this.phase === 'rest' ? (1 - Math.cos(this.elapsed * Math.PI / 1100)) * 0.55 : 0;
    const x = lerp(this.exit.x, seat.x, sitting);
    const y = lerp(this.exit.y - 6, seat.y, sitting);
    const footY = y + lerp(6, 9, sitting);
    const feet = [-1, 1].map((direction) => ({ x: x + direction * 2 + side * 7 * sitting, y: footY }));
    const knees = feet.map((foot) => ({ x: foot.x, y: lerp(y + 3, y + 1, sitting) }));
    const hands = feet.map((foot, index) => ({ x: lerp(x + (index * 2 - 1) * 5, foot.x, sitting), y: y + 1 }));
    this.pose.draw({ x, y: y - breath, facing: side > 0 ? 'right' : side < 0 ? 'left' : 'down',
      depth: lerp(this.exit.y, prop.y, sitting) + 0.6, feet, knees, ...fixedArms({ x, y: y - breath }, hands) });
    this.scene.player.body.reset(x + side * 7 * sitting, footY);
    this.breath = breath;
  }

  advance(delta, input) {
    if (input.interact && this.phase !== 'stand') {
      this.standFrom = this.sitting;
      this.phase = 'stand';
      this.elapsed = 0;
      this.scene.ui.showInteraction('');
    }
    this.elapsed += delta;
    if (this.phase === 'sit-down' && this.elapsed >= TRANSITION) {
      this.phase = 'rest';
      this.elapsed = 0;
    }
    if (this.phase === 'stand' && this.elapsed >= TRANSITION) return true;
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'bench', id: this.target.prop.id, phase: this.phase, breath: this.breath };
  }

  destroy() {
    this.pose.destroy();
  }
}
