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

// A shoulder and elbow are drawn at five pixels each. The torso follows
// the intersection of the two arms' reach circles as each hand changes rung.
export const ARM_SEGMENT = 5;
const REACH = ARM_SEGMENT * 2;

function grip(prop, rung, side = 0) {
  const offset = RUNGS[rung];
  return { x: prop.x + offset.x + side * 3, y: prop.y + offset.y + side * 4 };
}

function hipForHands(hands) {
  const centers = hands.map((hand, i) => ({ x: hand.x - (i * 2 - 1) * 4, y: hand.y + 6 }));
  const x = (centers[0].x + centers[1].x) / 2;
  const drop = Math.sqrt(Math.max(0, REACH ** 2 - (x - centers[0].x) ** 2));
  return { x, y: Math.min(centers[0].y, centers[1].y) + drop };
}

function elbowForHand(shoulder, hand, side) {
  const dx = hand.x - shoulder.x;
  const dy = hand.y - shoulder.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-8) return { x: shoulder.x + side * ARM_SEGMENT, y: shoulder.y };
  const bend = Math.sqrt(Math.max(0, ARM_SEGMENT ** 2 - (distance / 2) ** 2));
  return { x: (shoulder.x + hand.x) / 2 - dy / distance * bend * side,
    y: (shoulder.y + hand.y) / 2 + dx / distance * bend * side };
}

export function archPose(prop, rung, nextRung, phase, elapsed, exit) {
  let hands = [-1, 1].map((side) => grip(prop, rung, side));
  let hip = hipForHands(hands);
  let feet;
  if (phase === 'jump' || phase === 'drop') {
    const t = Math.min(1, elapsed / (phase === 'jump' ? JUMP : DROP));
    const progress = phase === 'jump' ? t : 1 - t * t;
    const ground = { x: exit.x, y: exit.y - 6 };
    const arc = phase === 'jump' ? -Math.sin(Math.PI * t) * 5 : 0;
    hip = { x: lerp(ground.x, hip.x, progress), y: lerp(ground.y, hip.y, progress) + arc };
    hands = hands.map((hand, i) => ({
      x: lerp(ground.x + (i * 2 - 1) * 5, hand.x, progress),
      y: lerp(ground.y + 1, hand.y, progress) + arc,
    }));
  } else if (phase === 'move') {
    const t = Math.min(1, elapsed / STEP);
    const leading = nextRung > rung ? 1 : 0;
    hands = hands.map((hand, i) => {
      const progress = Math.max(0, Math.min(1, i === leading ? t * 2 : (t - 0.5) * 2));
      const next = grip(prop, nextRung, i * 2 - 1);
      return { x: lerp(hand.x, next.x, progress), y: lerp(hand.y, next.y, progress) - Math.sin(Math.PI * progress) * 4 };
    });
    hip = hipForHands(hands);
    const swing = Math.sin(Math.PI * t) * Math.sign(nextRung - rung) * 4;
    feet = [{ x: hip.x - 2 + swing, y: hip.y + 6 }, { x: hip.x + 2 + swing, y: hip.y + 5 }];
  }
  const shoulders = [-1, 1].map((side) => ({ x: hip.x + side * 4, y: hip.y - 6 }));
  const elbows = shoulders.map((shoulder, i) => elbowForHand(shoulder, hands[i], i * 2 - 1));
  return { ...hip, hands, feet, shoulders, elbows };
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

  draw() {
    const { prop } = this.target;
    const pose = archPose(prop, this.rung, this.nextRung, this.phase, this.elapsed, this.exit);
    this.joints = pose.shoulders.map((shoulder, i) => ({
      upper: Math.hypot(shoulder.x - pose.elbows[i].x, shoulder.y - pose.elbows[i].y),
      lower: Math.hypot(pose.hands[i].x - pose.elbows[i].x, pose.hands[i].y - pose.elbows[i].y),
    }));
    this.pose.draw({ ...pose, facing: this.facing, depth: prop.y + 1 });
    this.scene.player.body.reset(pose.x, pose.y + 6);
  }

  drop(tired) {
    this.tired = tired;
    this.nextRung = this.rung;
    this.phase = 'drop';
    this.elapsed = 0;
    const { prop } = this.target;
    const landing = grip(prop, this.rung);
    this.exit.x = landing.x;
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
    return { kind: 'arch', phase: this.phase, rung: this.rung + 3, nextRung: this.nextRung + 3, hangTime: this.hangTime, arms: this.joints };
  }

  destroy() {
    this.pose.destroy();
  }
}
