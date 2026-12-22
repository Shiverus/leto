import { BoyPose } from './boy-pose.js';

// The third through sixth rungs, their grip centers sampled from the arch art.
const RUNGS = [
  { x: -21, y: -54 },
  { x: -11, y: -60 },
  { x: -1, y: -64 },
  { x: 10, y: -64 },
];
const JUMP = 440;
const STEP = 480;
const DROP = 500;
const LIMIT = 20_000;
const lerp = (a, b, t) => a + (b - a) * t;

export function findArchTarget(location, player) {
  const prop = location.props?.find(({ id }) => id === 'arch-climber');
  if (!prop) return null;
  const dx = Math.max(0, Math.abs(player.x - prop.x) - 38);
  const dy = Math.max(0, prop.y - 25 - player.y, player.y - prop.y);
  return Math.hypot(dx, dy) <= 19 ? { prop, label: 'E · Рукоход' } : null;
}

export class ArchClimber {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.rung = 0;
    this.nextRung = 0;
    this.phase = 'jump';
    this.elapsed = 0;
    this.hangTime = 0;
    this.facing = 'right';
    this.tired = false;
    this.draw();
    scene.ui.showInteraction('');
  }

  grip(rung, side = 0) {
    const { prop } = this.target;
    const offset = RUNGS[rung];
    return { x: prop.x + offset.x + side * 3, y: prop.y + offset.y + side * 4 };
  }

  draw() {
    const { prop } = this.target;
    const start = this.grip(this.rung);
    const end = this.grip(this.nextRung);
    let x = start.x;
    let y = start.y + 19;
    let hands = [-1, 1].map((side) => this.grip(this.rung, side));
    let feet;
    if (this.phase === 'jump') {
      const t = Math.min(1, this.elapsed / JUMP);
      x = lerp(this.exit.x, start.x, t);
      y = lerp(this.exit.y - 6, start.y + 19, t) - Math.sin(Math.PI * t) * 9;
      hands = hands.map((hand, i) => ({ x: lerp(x + (i * 2 - 1) * 5, hand.x, t), y: lerp(y, hand.y, t) }));
    } else if (this.phase === 'move') {
      const t = Math.min(1, this.elapsed / STEP);
      const leading = this.nextRung > this.rung ? 1 : 0;
      x = lerp(start.x, end.x, t);
      y = lerp(start.y, end.y, t) + 19 + Math.sin(Math.PI * t) * 3;
      hands = hands.map((hand, i) => {
        const phase = Math.max(0, Math.min(1, i === leading ? t * 2 : (t - 0.5) * 2));
        const next = this.grip(this.nextRung, i * 2 - 1);
        return { x: lerp(hand.x, next.x, phase), y: lerp(hand.y, next.y, phase) - Math.sin(Math.PI * phase) * 4 };
      });
      const swing = Math.sin(Math.PI * t) * Math.sign(this.nextRung - this.rung) * 4;
      feet = [{ x: x - 2 + swing, y: y + 6 }, { x: x + 2 + swing, y: y + 5 }];
    } else if (this.phase === 'drop') {
      const t = Math.min(1, this.elapsed / DROP);
      x = lerp(start.x, this.exit.x, t);
      y = lerp(start.y + 19, this.exit.y - 6, t * t);
      hands = hands.map((hand, i) => ({ x: lerp(hand.x, x + (i * 2 - 1) * 5, t), y: lerp(hand.y, y, t) }));
    }
    this.pose.draw({ x, y, facing: this.facing, depth: prop.y + 1, hands, feet });
    this.scene.player.body.reset(x, y + 6);
  }

  drop(tired) {
    this.tired = tired;
    this.nextRung = this.rung;
    this.phase = 'drop';
    this.elapsed = 0;
    const { prop } = this.target;
    const grip = this.grip(this.rung);
    this.exit.x = grip.x;
    this.exit.y = prop.y + 8;
    this.scene.ui.showInteraction('');
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'jump' && this.elapsed >= JUMP) {
      this.phase = 'hang';
      this.elapsed = 0;
      this.scene.ui.showInteraction('← → · Перекладины   E · Спрыгнуть');
    } else if (this.phase === 'hang' || this.phase === 'move') {
      this.hangTime += delta;
      if (this.phase === 'move' && this.elapsed >= STEP) {
        this.rung = this.nextRung;
        this.phase = 'hang';
        this.elapsed = 0;
      }
      if (this.phase === 'hang') {
        if (this.hangTime >= LIMIT || input.interact) {
          this.drop(this.hangTime >= LIMIT);
        } else {
          const next = Math.max(0, Math.min(RUNGS.length - 1, this.rung + input.horizontal));
          if (next !== this.rung) {
            this.nextRung = next;
            this.phase = 'move';
            this.elapsed = 0;
            this.facing = next > this.rung ? 'right' : 'left';
          }
        }
      }
    } else if (this.phase === 'drop' && this.elapsed >= DROP) {
      if (this.tired) this.scene.ui.showWorldMessage('руки устали');
      return true;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'arch', phase: this.phase, rung: this.rung + 3, nextRung: this.nextRung + 3, hangTime: this.hangTime };
  }

  destroy() {
    this.pose.destroy();
  }
}
