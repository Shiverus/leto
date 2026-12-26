import { BoyPose, LEG_SEGMENT } from './boy-pose.js';

const MOUNT = 330;
const END = 32;
const TOPS = [[-32, -19], [-18, -14], [-5, -13], [7, -15], [18, -19], [32, -23]];
const lerp = (a, b, t) => a + (b - a) * t;

export function findTyreTarget(location, player) {
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'tyres') continue;
    const dx = player.x - prop.x;
    if (Math.abs(dx) < 36 || Math.abs(dx) > 61 || Math.abs(player.y - prop.y + 5) > 19) continue;
    return { prop, side: Math.sign(dx), label: 'E · Залезть на шины' };
  }
  return null;
}

function tyreHeight(x) {
  const index = TOPS.findIndex(([px]) => px >= x);
  if (index <= 0) return TOPS[index < 0 ? TOPS.length - 1 : 0][1];
  const [a, b] = [TOPS[index - 1], TOPS[index]];
  return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
}

export class TyreWalk {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.x = target.side * END;
    this.facing = target.side < 0 ? 'right' : 'left';
    this.step = 0;
    this.phase = 'mount';
    this.elapsed = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop } = this.target;
    let x = prop.x + this.x;
    let y = prop.y + tyreHeight(this.x) - 6;
    let reach = 1;
    if (this.phase !== 'walk') {
      const t = Math.min(1, this.elapsed / MOUNT);
      reach = this.phase === 'mount' ? t : 1 - t;
      x = lerp(this.exit.x, x, reach);
      y = lerp(this.exit.y - 6, y, reach) - Math.sin(Math.PI * reach) * 5;
    }
    const lean = Math.sin(this.step * 0.5) * 3 * reach;
    const hands = [-1, 1].map((side) => ({ x: x + lean + side * lerp(5, 8, reach), y: y + lerp(-1, -6 + side * Math.sin(this.step) * 2, reach) }));
    const stride = Math.sin(this.step) * 2.5 * reach;
    const drop = Math.sqrt((2 * LEG_SEGMENT) ** 2 - stride ** 2);
    const groundY = y + 6;
    y = groundY - 1 - drop;
    const feet = [-1, 1].map((side) => ({ x: x + side * (2 + stride), y: groundY - Math.max(0, side * stride) }));
    const rig = this.pose.draw({ x, y, facing: this.facing, lean, feet, hands, depth: prop.y + 1, stick: this.scene.stickEquipped });
    this.armLengths = rig.shoulders.map((shoulder, i) => ({
      upper: Math.hypot(rig.elbows[i].x - shoulder.x, rig.elbows[i].y - shoulder.y),
      lower: Math.hypot(rig.hands[i].x - rig.elbows[i].x, rig.hands[i].y - rig.elbows[i].y),
    }));
    this.scene.player.body.reset(x, groundY);
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'mount' && this.elapsed >= MOUNT) {
      this.phase = 'walk';
      this.scene.ui.showInteraction('A D · Идти по шинам   E · Сойти');
    } else if (this.phase === 'walk') {
      const next = this.x + input.horizontal * delta * 0.035;
      this.x = Math.max(-END, Math.min(END, next));
      this.step += Math.abs(input.horizontal) * delta * 0.017;
      if (input.horizontal) this.facing = input.horizontal < 0 ? 'left' : 'right';
      if (input.interact || Math.abs(next) > END) {
        this.exit.x = this.target.prop.x + (input.interact ? this.x : Math.sign(next) * 48);
        this.exit.y = this.target.prop.y + 8;
        this.scene.direction = this.facing;
        this.phase = 'leave';
        this.elapsed = 0;
        this.scene.ui.showInteraction('');
      }
    } else if (this.phase === 'leave' && this.elapsed >= MOUNT) return true;
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'tyres', phase: this.phase, id: this.target.prop.id, facing: this.facing, x: this.x, stick: this.scene.stickEquipped, arms: this.armLengths };
  }

  destroy() {
    this.pose.destroy();
  }
}
