import { BoyPose } from './boy-pose.js';
import { HOP_SEQUENCE, hopscotchRows } from '../world/hopscotch.js';

const JUMP_TIME = 300;
const lerp = (a, b, t) => a + (b - a) * t;

export function findHopscotchTarget(location, player) {
  const chalk = location.asphaltDetails?.chalk;
  if (!chalk || player.y < chalk.y + 5 || Math.hypot(player.x - chalk.x, player.y - chalk.y) > 27) return null;
  return { rows: hopscotchRows(chalk), label: 'E · Классики' };
}

function landing(row, support, facing) {
  const { x, y, cells } = row;
  const rightFoot = facing === 'up' ? 1 : 0;
  const raised = support === 'both' ? -1 : support === 'right' ? 1 - rightFoot : rightFoot;
  // On a double row each shoe lands inside its square near the shared line.
  const feet = [-1, 1].map((side, i) => ({
    x: x + (cells.length === 2 ? side * 3.5 : raised === i ? side * 4 : 0),
    y: y - (raised === i ? 7 : 0),
  }));
  const knees = [-1, 1].map((side, i) => raised === i ? { x: x + side * 6, y: y - 3 } : { x: (x + side * 2 + feet[i].x) / 2, y: y - 3 });
  return { x, y: y - 5.5, feet, knees, facing, support, numbers: cells.map(({ number }) => number) };
}

function ground(exit, facing) {
  return { x: exit.x, y: exit.y - 6, feet: [-1, 1].map((side) => ({ x: exit.x + side * 2, y: exit.y })),
    knees: [-1, 1].map((side) => ({ x: exit.x + side * 2, y: exit.y - 3 })), facing, support: 'both', numbers: [] };
}

export class Hopscotch {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.landings = [ground(exit, 'up'), ...HOP_SEQUENCE.map(([row, support], i) => landing(target.rows[row], support, i < 7 ? 'up' : 'down')), ground(exit, 'down')];
    this.jump = 1;
    this.elapsed = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const from = this.landings[this.jump - 1];
    const to = this.landings[this.jump];
    const t = Math.min(1, this.elapsed / JUMP_TIME);
    const progress = Math.min(1, t / 0.82);
    const lift = Math.sin(Math.PI * progress) * 9;
    const x = lerp(from.x, to.x, progress);
    const y = lerp(from.y, to.y, progress) - lift;
    const feet = from.feet.map((foot, i) => ({ x: lerp(foot.x, to.feet[i].x, progress), y: lerp(foot.y, to.feet[i].y, progress) - lift }));
    const knees = from.knees.map((knee, i) => ({ x: lerp(knee.x, to.knees[i].x, progress), y: lerp(knee.y, to.knees[i].y, progress) - lift }));
    const facing = progress < 0.5 ? from.facing : to.facing;
    const hands = [-1, 1].map((side) => {
      const swing = Math.sin(this.jump * 1.7 + side * 2 + progress * Math.PI);
      return { x: x + side * (7 + 1.5 * swing), y: y - 5 + swing * 3 };
    });
    const rig = this.pose.draw({ x, y, facing, feet, knees, hands, depth: Math.max(from.y, to.y) + 7, stick: this.scene.stickEquipped });
    this.scene.player.body.reset(x, y + 6);
    this.frame = { facing, lift, numbers: to.numbers, support: to.support, landed: progress === 1, feet: rig.feet, stick: this.scene.stickEquipped };
  }

  advance(delta) {
    this.elapsed += delta;
    while (this.elapsed >= JUMP_TIME) {
      this.elapsed -= JUMP_TIME;
      this.jump += 1;
      if (this.jump >= this.landings.length) {
        this.scene.direction = 'down';
        return true;
      }
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'hopscotch', jump: this.jump, ...this.frame };
  }

  destroy() {
    this.pose.destroy();
  }
}
