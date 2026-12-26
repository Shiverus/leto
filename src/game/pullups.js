import { ARM_SEGMENT, BoyPose } from './boy-pose.js';
import { advancePullupMotion, createPullupMotion, PULLUP_LIMIT, restAfterPullups } from '../world/pullup-motion.js';

const SECTIONS = [
  { x: -35, y: -31 },
  { x: -2, y: -42 },
  { x: 31, y: -49 },
];
const GRIP_OFFSET = 7;
const LIFT = Math.sqrt((2 * ARM_SEGMENT) ** 2 - (GRIP_OFFSET - 4) ** 2);
const HANG = 6 + LIFT;

export function findPullupTarget(location, player) {
  let nearest;
  let best = 25;
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'pullups') continue;
    const distanceY = Math.max(0, prop.y - 16 - player.y, player.y - prop.y);
    if (distanceY > 20) continue;
    for (const [section, offset] of SECTIONS.entries()) {
      const x = prop.x + offset.x;
      const distance = Math.hypot(player.x - x, distanceY);
      if (distance < best) {
        nearest = { prop, section, x, barY: prop.y + offset.y, label: 'E · Турник' };
        best = distance;
      }
    }
  }
  return nearest;
}

const lerp = (a, b, t) => a + (b - a) * t;

export class Pullups {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.facing = exit.y < target.prop.y - 8 ? 'down' : 'up';
    this.phase = target.section === 2 ? 'fail' : 'jump';
    this.elapsed = 0;
    this.motion = createPullupMotion(scene.pullupFatigue);
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { x, barY, prop } = this.target;
    let hipX = x;
    let hipY = barY + HANG;
    let reach = 1;
    if (this.phase === 'jump') {
      const t = Math.min(1, this.elapsed / 380);
      hipX = lerp(this.exit.x, x, t);
      hipY = lerp(this.exit.y - 6, hipY, t) - Math.sin(Math.PI * t) * 7;
      reach = t;
    } else if (this.phase === 'exercise') {
      hipY -= this.motion.height * LIFT;
    } else if (this.phase === 'drop') {
      const t = Math.min(1, this.elapsed / 360);
      hipX = lerp(x, this.exit.x, t);
      hipY = lerp(hipY - this.motion.height * LIFT, this.exit.y - 6, t) - Math.sin(Math.PI * t) * 3;
      reach = 1 - t;
    } else if (this.phase === 'fail') {
      const t = this.elapsed % 420 / 420;
      hipX = this.exit.x;
      hipY = this.exit.y - 6 - Math.sin(Math.PI * t) * 13;
      reach = Math.sin(Math.PI * t) * 0.3;
    }
    const depth = prop.y + 1;
    this.pose.draw({
      x: hipX, y: hipY, depth, facing: this.facing,
      hands: [-1, 1].map((side) => ({
        x: lerp(hipX + side * 5, x + side * GRIP_OFFSET, reach),
        y: lerp(hipY, barY, reach),
      })),
    });
    this.scene.player.body.reset(hipX, hipY + 6);
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'jump' && this.elapsed >= 380) {
      this.phase = 'exercise';
      this.elapsed = 0;
      this.scene.ui.showInteraction('Q · Подтянуться   E · Спрыгнуть');
    } else if (this.phase === 'exercise') {
      if (input.interact) {
        this.phase = 'drop';
        this.elapsed = 0;
        this.scene.ui.showInteraction('');
      } else {
        advancePullupMotion(this.motion, delta, input.action);
        if (this.motion.fatigue.reps === PULLUP_LIMIT) {
          restAfterPullups(this.motion.fatigue);
          this.phase = 'drop';
          this.elapsed = 0;
          this.scene.ui.showWorldMessage('больше не могу, руки устали');
          this.scene.ui.showInteraction('');
        }
      }
    } else if (this.phase === 'drop' && this.elapsed >= 360) {
      return true;
    } else if (this.phase === 'fail' && this.elapsed >= 1260) {
      this.scene.ui.showWorldMessage('слишком высоко');
      return true;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'pullups', id: this.target.prop.id, section: this.target.section,
      phase: this.phase === 'exercise' ? this.motion.phase : this.phase, facing: this.facing,
      reps: this.motion.fatigue.reps, height: this.motion.height, targetHeight: this.motion.target, presses: this.motion.presses };
  }

  destroy() {
    this.pose.destroy();
  }
}
