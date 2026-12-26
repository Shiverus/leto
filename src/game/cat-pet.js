import { BoyPose } from './boy-pose.js';

const APPROACH_TIME = 300;
const STROKE_TIME = 650;
const STROKES = 3;
const lerp = (a, b, t) => a + (b - a) * t;

export class CatPet {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.pose = new BoyPose(scene);
    this.phase = 'approach';
    this.elapsed = 0;
    this.strokes = 0;
    this.draw();
    scene.ui.showInteraction('');
  }

  draw() {
    const { prop, stance } = this.target;
    let crouch = 1;
    if (this.phase !== 'pet') {
      const t = Math.min(1, this.elapsed / APPROACH_TIME);
      crouch = this.phase === 'approach' ? t : 1 - t;
    }
    const x = lerp(this.exit.x, stance.x, crouch);
    const footY = lerp(this.exit.y, stance.y, crouch);
    const y = footY - lerp(6, stance.y > prop.y ? 5.6 : 4.3, crouch);
    const lean = Math.sign(prop.x - stance.x) * crouch * 2.25;
    const handIndex = stance.facing === 'left' ? 0 : 1;
    const t = this.phase === 'pet' ? this.elapsed % STROKE_TIME / STROKE_TIME : 0;
    const petX = prop.x + Math.sign(stance.x - prop.x) * (prop.footprint[0] / 2 - 2) + Math.sin(t * Math.PI * 2) * 1.6;
    const petY = prop.y - (prop.pose === 'sit' || prop.pose === 'groom' ? 8 : 4) - 1.2 * (1 - Math.sin(t * Math.PI));
    const hands = [-1, 1].map((side, i) => {
      const rest = { x: x + lean + side * 4, y };
      return i === handIndex ? { x: lerp(rest.x, petX, crouch), y: lerp(rest.y, petY, crouch) } : rest;
    });
    const feet = [-1, 1].map((side) => ({ x: x + side * lerp(2, 3, crouch), y: footY }));
    const knees = [-1, 1].map((side) => ({ x: x + side * (2 + crouch * 2), y: footY - lerp(3, 2, crouch) }));
    this.pose.draw({ x, y, lean, feet, knees, hands, facing: stance.facing, depth: Math.max(footY, prop.y) + 0.5 });
    this.scene.player.body.reset(x, footY);
  }

  advance(delta) {
    this.elapsed += delta;
    if (this.phase === 'approach' && this.elapsed >= APPROACH_TIME) {
      this.phase = 'pet';
      this.elapsed -= APPROACH_TIME;
      this.scene.cats.setPetting(this.target.prop.id, true);
    }
    if (this.phase === 'pet') {
      this.strokes = Math.min(STROKES, Math.floor(this.elapsed / STROKE_TIME));
      if (this.strokes === STROKES) {
        this.phase = 'return';
        this.elapsed -= STROKE_TIME * STROKES;
        this.scene.cats.setPetting(this.target.prop.id, false);
      }
    }
    if (this.phase === 'return' && this.elapsed >= APPROACH_TIME) return true;
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'cat-pet', id: this.target.prop.id, phase: this.phase, strokes: this.strokes };
  }

  destroy() {
    this.scene.cats.setPetting(this.target.prop.id, false);
    this.pose.destroy();
  }
}
