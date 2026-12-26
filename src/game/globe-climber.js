import { BoyPose, fixedArms } from './boy-pose.js';

const MOUNT_TIME = 380;
const CLIMB_TIME = 2700;
const lerp = (a, b, t) => a + (b - a) * t;

export function findGlobeTarget(location, player) {
  const prop = location.props?.find(({ id }) => id === 'globe-climber');
  if (!prop) return null;
  const dx = Math.max(0, Math.abs(player.x - prop.x) - 28);
  const dy = Math.max(0, prop.y - 20 - player.y, player.y - prop.y);
  if (Math.hypot(dx, dy) > 20) return null;
  return { prop, side: player.x < prop.x ? -1 : 1, label: 'E · Лазалка-шар' };
}

// The hip follows a meridian of the projected spherical frame. Near the top
// the child straightens up, placing both feet on its uppermost crossbar.
export function globePose(prop, side, progress, mount, exit) {
  const angle = (1 - progress) * 2.3;
  const stand = Math.max(0, (progress - 0.85) / 0.15);
  const x = lerp(exit.x, prop.x + side * 34 * Math.sin(angle), mount);
  const y = lerp(exit.y - 6, prop.y - 47 - 31 * Math.cos(angle) + 9 - 15 * stand, mount);
  const step = progress * 5 * 2 * Math.PI;
  const grips = [-1, 1].map((hand) => ({
    x: x + hand * (4 + stand * 3) - side * Math.sin(angle) * mount * (1 - stand),
    y: y + lerp(0, -10 + Math.sin(step + hand * Math.PI / 2) * 1.7, mount * (1 - stand)),
  }));
  const feet = [-1, 1].map((foot) => ({
    x: x + foot * 2 + Math.sin(step + foot * Math.PI / 2) * mount * (1 - stand) * 2,
    y: y + 6 - (1 + Math.cos(step + foot * Math.PI / 2)) * 1.8 * mount * (1 - stand),
  }));
  return { x, y, feet, ...fixedArms({ x, y }, grips) };
}

export class GlobeClimber {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.progress = 0;
    this.mount = 0;
    this.phase = 'mount';
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop, side } = this.target;
    const pose = globePose(prop, side, this.progress, this.mount, this.exit);
    this.pose.draw({ ...pose, facing: this.progress > 0.98 ? 'down' : 'up', depth: prop.y + 1 });
    this.scene.player.body.reset(pose.x, pose.y + 6);
    this.joints = pose.shoulders.map((shoulder, i) => ({
      upper: Math.hypot(shoulder.x - pose.elbows[i].x, shoulder.y - pose.elbows[i].y),
      lower: Math.hypot(pose.hands[i].x - pose.elbows[i].x, pose.hands[i].y - pose.elbows[i].y),
    }));
  }

  advance(delta, input) {
    if (this.phase === 'mount') {
      this.mount = Math.min(1, this.mount + delta / MOUNT_TIME);
      if (this.mount === 1) {
        this.phase = 'climb';
        this.scene.ui.showInteraction('W S · Лазать   E · Слезть');
      }
    } else if (this.phase === 'climb') {
      if (input.interact) {
        this.phase = 'leave';
        this.scene.ui.showInteraction('');
      } else {
        this.progress = Math.max(0, Math.min(1, this.progress - input.vertical * delta / CLIMB_TIME));
      }
    } else if (this.progress > 0) {
      this.progress = Math.max(0, this.progress - delta / CLIMB_TIME);
    } else {
      this.mount = Math.max(0, this.mount - delta / MOUNT_TIME);
      if (this.mount === 0) return true;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'globe', phase: this.phase, progress: this.progress, side: this.target.side, arms: this.joints };
  }

  destroy() {
    this.pose.destroy();
  }
}
