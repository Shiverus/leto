import { BoyPose, fixedArms } from './boy-pose.js';

const LEFT = -32;
const RIGHT = 29;
const TOP = -28;
const BOTTOM = -4;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;

export function findLadderTarget(location, player) {
  const prop = location.props?.find(({ id }) => id === 'ladder-climber');
  if (!prop) return null;
  const offset = player.x - prop.x;
  if (player.y < prop.y || player.y > prop.y + 24 || offset < -52 || offset > 18) return null;
  const rings = offset > -17;
  return { prop, rings, label: rings ? 'E · Лазать по кольцам' : 'E · Лестница' };
}

export class LadderClimber {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.phase = 'mount';
    this.elapsed = 0;
    this.x = target.rings ? 6 : LEFT;
    this.y = target.rings ? -16 : BOTTOM;
    this.lean = 0;
    this.cycle = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop } = this.target;
    let x = prop.x + this.x;
    let y = prop.y + this.y;
    let reach = 1;
    if (this.phase === 'mount' || this.phase === 'leave') {
      const t = Math.min(1, this.elapsed / 350);
      reach = this.phase === 'mount' ? t : 1 - t;
      x = lerp(this.exit.x, x, reach);
      y = lerp(this.exit.y - 6, y, reach) - Math.sin(Math.PI * reach) * 5;
    }
    const sliding = this.phase === 'slide';
    const bar = this.phase === 'bar';
    const rings = this.phase === 'rings';
    const hands = [-1, 1].map((side) => ({
      x: x + side * (bar ? 6 : rings ? 7 : 5),
      y: y + lerp(1, sliding ? -4 : -13 + Math.sin(this.cycle + side * Math.PI / 2) * 3, reach),
    }));
    const feet = [-1, 1].map((side) => ({
      x: x + side * (sliding ? 4 : 2),
      y: y + 6 - (1 + Math.sin(this.cycle + side * Math.PI / 2)) * 2 * reach,
    }));
    this.pose.draw({ x, y, feet, lean: this.lean, ...fixedArms({ x, y }, hands, this.lean), facing: sliding ? 'down' : 'up', depth: prop.y + 1 });
    this.scene.player.body.reset(x, y + 6);
  }

  leave() {
    this.phase = 'leave';
    this.elapsed = 0;
    this.scene.ui.showInteraction('');
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'mount' && this.elapsed >= 350) {
      this.phase = this.target.rings ? 'rings' : 'ladder';
      this.elapsed = 0;
      this.scene.ui.showInteraction(this.target.rings ? 'E · Слезть' : 'W S · Лестница   E · Слезть');
    } else if (this.phase === 'ladder') {
      this.y = clamp(this.y + input.vertical * delta * 0.024, TOP, BOTTOM);
      this.cycle += Math.abs(input.vertical) * delta * 0.018;
      if (input.interact || (input.vertical > 0 && this.y === BOTTOM)) this.leave();
      else if (this.y === TOP) {
        this.phase = 'bar';
        this.scene.ui.showInteraction('A D · Перекладина   S · Лестница   E · Слезть');
      }
    } else if (this.phase === 'bar') {
      this.x = clamp(this.x + input.horizontal * delta * 0.027, LEFT, RIGHT);
      this.cycle += Math.abs(input.horizontal) * delta * 0.018;
      if (input.interact) this.leave();
      else if (this.x === RIGHT) {
        this.phase = 'slide';
        this.scene.ui.showInteraction('');
      } else if (this.x === LEFT && input.vertical > 0) {
        this.phase = 'ladder';
        this.scene.ui.showInteraction('W S · Лестница   E · Слезть');
      }
    } else if (this.phase === 'slide') {
      this.y = Math.min(BOTTOM, this.y + delta * 0.065);
      if (this.y === BOTTOM) {
        this.exit.x = this.target.prop.x + RIGHT;
        this.exit.y = this.target.prop.y + 9;
        this.leave();
      }
    } else if (this.phase === 'rings') {
      // Loop through the large lower ring and the smaller ring above it.
      const t = this.elapsed / 950;
      this.x = -3 + Math.sin(t) * 7 + Math.cos(t) * 9;
      this.y = -16 - (1 - Math.cos(t)) * 12;
      this.lean = Math.sin(t) * 2;
      this.cycle += delta * 0.015;
      if (input.interact) this.leave();
    } else if (this.phase === 'leave' && this.elapsed >= 350) return true;
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'ladder', phase: this.phase, segment: this.target.rings ? 'rings' : 'ladder', x: this.x, y: this.y };
  }

  destroy() {
    this.pose.destroy();
  }
}
