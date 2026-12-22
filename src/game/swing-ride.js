import { BoyPose, pixelLine } from './boy-pose.js';
import { advanceSwingMotion, swingProjection, wrappedAngle } from '../world/swing-motion.js';

const OFFSETS = [-13, 11];
const lerp = (a, b, t) => a + (b - a) * t;

export function findSwingTarget(location, player) {
  const prop = location.props?.find(({ kind }) => kind === 'swing');
  if (!prop) return null;
  const dx = Math.max(0, Math.abs(player.x - prop.x) - 34);
  const dy = Math.max(0, prop.y - 12 - player.y, player.y - prop.y);
  if (Math.hypot(dx, dy) > 21) return null;
  const seat = player.x < prop.x - 1 ? 0 : 1;
  return { prop, seat, label: 'E · Сесть на качели' };
}

export class SwingRide {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.seat = scene.add.graphics();
    this.frame = scene.children.getByName(target.prop.id);
    this.frame.setTexture(`yard-swing-free-${target.seat}`);
    this.motion = { angle: 0, velocity: 0 };
    this.phase = 'jump';
    this.elapsed = 0;
    this.input = 0;
    this.x = target.prop.x + OFFSETS[target.seat];
    this.pivot = target.prop.y - 50;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop } = this.target;
    const { height, depth, verticalScale } = swingProjection(this.motion.angle);
    const seatY = this.pivot + height * 36 + depth * 15;
    const chairDepth = prop.y + (depth >= 0 ? 1 : -0.5);
    const g = this.seat.clear().setDepth(chairDepth);
    for (const side of [-1, 1]) {
      const pivot = { x: this.x + side * 7, y: this.pivot };
      const end = { x: this.x + side * 7, y: seatY };
      pixelLine(g, pivot, end, 0x3f3139, 3);
      pixelLine(g, pivot, end, 0xc28136, 2);
      pixelLine(g, { x: pivot.x - 1, y: pivot.y }, { x: end.x - 1, y: end.y }, 0xf6c76a, 1);
    }
    const seatDepth = 3 + Math.abs(depth) * 2;
    g.fillStyle(0x663c36).fillRect(this.x - 8, Math.round(seatY), 17, 3);
    g.fillStyle(0xcf6438).fillRect(this.x - 8, Math.round(seatY - seatDepth + 1), 17, Math.round(seatDepth));
    g.fillStyle(0xebb065).fillRect(this.x - 8, Math.round(seatY - seatDepth), 17, 2);
    // The seat back follows the same radial projection as the chains.
    const backY = seatY - 12 * verticalScale;
    pixelLine(g, { x: this.x - 7, y: backY }, { x: this.x + 7, y: backY }, 0xb9593a, 3);
    let x = this.x;
    let y = seatY - 2;
    let scale = verticalScale;
    let reach = 1;
    if (this.phase === 'jump' || this.phase === 'dismount') {
      const t = Math.min(1, this.elapsed / 420);
      const progress = this.phase === 'jump' ? t : 1 - t;
      x = lerp(this.exit.x, this.x, progress);
      y = lerp(this.exit.y - 6, seatY - 2, progress) - Math.sin(Math.PI * progress) * 8;
      reach = progress;
      scale = 1;
    }
    // Pumping forward extends both legs; pumping backward tucks the knees.
    // With neither key held the feet dangle even while the swing coasts.
    const leg = this.input > 0 ? 9 : this.input < 0 ? 2 : 5;
    const feet = [-1, 1].map((side) => ({ x: x + side * (this.input > 0 ? 3 : 2), y: y + lerp(6, leg, reach) }));
    const hands = [-1, 1].map((side) => ({ x: x + side * lerp(5, 7, reach), y: y - 10 * reach }));
    this.pose.draw({ x, y, facing: 'down', depth: prop.y + 1.2, hands, feet, bend: reach * 2, verticalScale: scale });
    this.scene.player.body.reset(x, y + 6 * scale);
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'jump' && this.elapsed >= 420) {
      this.phase = 'ride';
      this.elapsed = 0;
      this.scene.ui.showInteraction('W S · Раскачиваться   E · Слезть');
    } else if (this.phase === 'ride' || this.phase === 'brake') {
      if (input.interact && this.phase === 'ride') {
        this.phase = 'brake';
        this.scene.ui.showInteraction('Остановка качелей…');
      }
      this.input = this.phase === 'ride' ? input.vertical : 0;
      advanceSwingMotion(this.motion, this.input, delta, this.phase === 'brake');
      if (this.phase === 'brake' && Math.abs(wrappedAngle(this.motion.angle)) < 0.08 && Math.abs(this.motion.velocity) < 0.2) {
        this.motion.angle = 0;
        this.motion.velocity = 0;
        this.phase = 'dismount';
        this.elapsed = 0;
        this.exit.x = this.x;
        this.exit.y = this.target.prop.y + 9;
      }
    } else if (this.phase === 'dismount' && this.elapsed >= 420) {
      return true;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'swing', seat: this.target.seat, phase: this.phase, angle: this.motion.angle,
      velocity: this.motion.velocity, input: this.input };
  }

  destroy() {
    this.pose.destroy();
    this.seat.destroy();
    this.frame.setTexture('yard-swing');
  }
}
