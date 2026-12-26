import { BoyPose, fixedArms } from './boy-pose.js';

const JUMP_DURATION = 440;
const DISMOUNT_DURATION = 320;
const LEG_SEGMENT = 2.5;
const lerp = (start, end, t) => start + (end - start) * t;

export function benchPose(target, exit, phase, elapsed) {
  const { prop, seat, side } = target;
  const resting = phase === 'rest';
  const leaving = phase === 'dismount';
  const t = resting ? 1 : Math.min(1, elapsed / (leaving ? DISMOUNT_DURATION : JUMP_DURATION));
  const progress = t * t * (3 - 2 * t);
  const seated = leaving ? 1 - progress : progress;
  const arc = 4 * t * (1 - t);
  const x = lerp(exit.x, seat.x, seated);
  const y = lerp(exit.y - 6, seat.y - 1, seated) - arc * (leaving ? 5 : 11);
  const ground = { x: lerp(exit.x, seat.x + side * 4, seated), y: lerp(exit.y, seat.y + 9, seated) };
  const breath = resting ? (1 - Math.cos(elapsed * Math.PI / 1100)) * 0.55 : 0;
  const torsoAngle = (side || 1) * breath * 0.14;
  const lean = Math.sin(torsoAngle) * 7;
  const bend = (1 - Math.cos(torsoAngle)) * 7;
  const thigh = Math.min(1, seated + arc * 0.4) * Math.PI / 2;
  const shin = seated * 0.1 - arc * 0.75;
  const knees = [];
  const feet = [];
  const grips = [];
  for (const legSide of [-1, 1]) {
    const forward = side || legSide;
    const knee = { x: x + legSide * 2 + forward * Math.sin(thigh) * LEG_SEGMENT, y: y + 1 + Math.cos(thigh) * LEG_SEGMENT };
    knees.push(knee);
    feet.push({ x: knee.x + forward * Math.sin(shin) * LEG_SEGMENT, y: knee.y + Math.cos(shin) * LEG_SEGMENT });
    grips.push({ x: x + legSide * 4 + side * (seated - arc), y: y + 1 - 2 * seated - arc * 5 });
  }
  return {
    x, y, ground, breath, depth: lerp(exit.y, prop.y, seated) + 0.6,
    facing: side > 0 ? 'right' : side < 0 ? 'left' : 'down',
    knees, feet, lean, bend, ...fixedArms({ x, y: y + bend }, grips, lean),
  };
}

export class BenchRest {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.phase = 'jump';
    this.elapsed = 0;
    scene.shadow.setVisible(true);
    scene.ui.clearWorldMessage();
    scene.ui.showInteraction('');
    this.draw();
  }

  draw() {
    const frame = benchPose(this.target, this.exit, this.phase, this.elapsed);
    this.pose.draw(frame);
    // Keep the camera and shadow at ground level through the hop.
    this.scene.player.body.reset(frame.ground.x, frame.ground.y);
    this.breath = frame.breath;
  }

  advance(delta, input) {
    if (input.interact && this.phase === 'rest') {
      this.phase = 'dismount';
      this.elapsed = 0;
      this.scene.ui.showInteraction('');
    }
    this.elapsed += delta;
    if (this.phase === 'jump' && this.elapsed >= JUMP_DURATION) {
      this.phase = 'rest';
      this.elapsed -= JUMP_DURATION;
      this.scene.ui.showInteraction('E · Встать');
    }
    if (this.phase === 'dismount' && this.elapsed >= DISMOUNT_DURATION) return true;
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
