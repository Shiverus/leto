import { BoyPose, pixelLine } from './boy-pose.js';
import { advanceCarouselMotion, carouselSeat, MOTION_LINES_SPEED, pushCarousel } from '../world/carousel-motion.js';

const SEAT_COUNT = 6;
const lerp = (a, b, t) => a + (b - a) * t;

export function findCarouselTarget(location, player, visuals) {
  let nearest;
  let best = Infinity;
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'carousel') continue;
    const dx = Math.max(0, Math.abs(player.x - prop.x) - 34);
    const dy = Math.max(0, prop.y - 30 - player.y, player.y - prop.y);
    if (Math.hypot(dx, dy) > 22) continue;
    const angle = visuals.get(prop.id)?.angle ?? 0;
    for (let seat = 0; seat < SEAT_COUNT; seat += 1) {
      const position = carouselSeat(prop, angle, seat);
      const distance = Math.hypot(player.x - position.x, player.y - position.y);
      if (distance < best) {
        nearest = { prop, seat, angle, label: 'E · Сесть на карусель' };
        best = distance;
      }
    }
  }
  return nearest;
}

function pixelEllipse(g, x, y, rx, ry, color) {
  g.fillStyle(color);
  for (let row = -ry; row <= ry; row += 1) {
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)));
    g.fillRect(Math.round(x - half), Math.round(y + row), half * 2 + 1, 1);
  }
}

function circleTrail(g, x, y, rx, ry, start, span, color, width) {
  const segments = 16;
  for (let i = 0; i < segments; i += 1) {
    const a = start + span * i / segments;
    const b = start + span * (i + 1) / segments;
    pixelLine(g, { x: x + Math.cos(a) * rx, y: y + Math.sin(a) * ry },
      { x: x + Math.cos(b) * rx, y: y + Math.sin(b) * ry }, color,
      i < 3 || i > segments - 4 ? 1 : width);
  }
}

// The visual stays at the final rotation when the player steps off.
class CarouselVisual {
  constructor(scene, prop) {
    this.prop = prop;
    this.angle = 0;
    scene.children.getByName(prop.id).setVisible(false);
    this.platform = scene.add.graphics();
    this.pole = scene.add.graphics();
    this.seats = Array.from({ length: SEAT_COUNT }, () => scene.add.graphics());
    this.trails = scene.add.graphics();
  }

  draw(angle, fast) {
    this.angle = angle;
    const { prop } = this;
    const x = prop.x;
    const y = prop.y - 21;
    const base = this.platform.clear().setDepth(prop.y - 31);
    pixelEllipse(base, x, y + 3, 36, 18, 0x2c3344);
    pixelEllipse(base, x, y + 1, 36, 18, 0x36566d);
    pixelEllipse(base, x, y, 35, 17, 0x65a79e);
    if (!fast) {
      for (let i = 0; i < SEAT_COUNT; i += 1) {
        const seat = carouselSeat(prop, angle, i);
        pixelLine(base, { x, y }, { x: seat.x, y: seat.y + 3 }, 0x31516b, 2);
      }
    }
    for (const [index, graphics] of this.seats.entries()) {
      const seat = carouselSeat(prop, angle, index);
      const g = graphics.clear().setDepth(seat.y + 0.1);
      g.setVisible(!fast);
      if (fast) continue;
      const color = index % 2 === 0 ? 0xe64c33 : 0xffb52e;
      pixelLine(g, { x, y: prop.y - 44 }, { x: seat.x, y: seat.y - 11 }, 0x713a36, 3);
      pixelLine(g, { x, y: prop.y - 45 }, { x: seat.x, y: seat.y - 12 }, 0xe77a48, 2);
      pixelLine(g, { x: seat.x, y: seat.y - 12 }, { x: seat.x, y: seat.y + 2 }, 0x805044, 3);
      pixelLine(g, { x: seat.x - 1, y: seat.y - 12 }, { x: seat.x - 1, y: seat.y + 2 }, 0xf8c36a, 1);
      pixelEllipse(g, seat.x, seat.y + 1, 8, 4, 0x6a3434);
      pixelEllipse(g, seat.x, seat.y, 8, 3, color);
    }
    const pole = this.pole.clear().setDepth(y + 0.5);
    pole.fillStyle(0x2d5653).fillRect(x - 2, prop.y - 44, 5, 24);
    pole.fillStyle(0x5b9b7f).fillRect(x - 2, prop.y - 44, 2, 23);
    pixelEllipse(pole, x, prop.y - 45, 4, 3, 0xe65835);
    this.trails.clear().setDepth(prop.y + 1).setVisible(fast);
    if (fast) {
      for (let i = 0; i < 6; i += 1) {
        const start = angle * 1.4 + i * Math.PI / 3;
        circleTrail(this.trails, x, y - 1, 39, 18, start, 0.83, 0x343746, 4);
        circleTrail(this.trails, x, y - 2, 39, 18, start, 0.78, i % 2 ? 0xf8ce79 : 0xe76f43, 3);
        circleTrail(this.trails, x, y - 9, 28, 13, start + 0.25, 0.75, 0xece3bb, 2);
        circleTrail(this.trails, x, y - 14, 32, 11, start - 0.15, 0.58, 0xc67d52, 2);
      }
    }
  }
}

export class CarouselRide {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.origin = { ...exit };
    this.motion = { angle: target.angle, speed: 0 };
    this.visual = scene.carouselVisuals.get(target.prop.id) ?? new CarouselVisual(scene, target.prop);
    scene.carouselVisuals.set(target.prop.id, this.visual);
    this.pose = new BoyPose(scene);
    this.phase = 'jump';
    this.elapsed = 0;
    this.presses = 0;
    this.reachedMotionLines = false;
    this.seatPosition = carouselSeat(target.prop, this.motion.angle, target.seat);
    this.draw();
    scene.ui.showInteraction('');
  }

  get cameraTarget() {
    const { prop } = this.target;
    return { x: prop.x, y: prop.y - 21 };
  }

  draw() {
    const { prop, seat } = this.target;
    const fast = this.motion.speed >= MOTION_LINES_SPEED;
    this.reachedMotionLines ||= fast;
    this.visual.draw(this.motion.angle, fast);
    this.seatPosition = carouselSeat(prop, this.motion.angle, seat);
    let { x, y } = this.seatPosition;
    let reach = 1;
    if (this.phase === 'jump' || this.phase === 'dismount') {
      const t = Math.min(1, this.elapsed / 420);
      reach = this.phase === 'jump' ? t : 1 - t;
      const ground = this.phase === 'jump' ? this.origin : this.exit;
      x = lerp(ground.x, x, reach);
      y = lerp(ground.y - 6, y, reach) - Math.sin(Math.PI * reach) * 7;
    }
    this.pose.setVisible(!fast);
    if (!fast) {
      this.pose.draw({
        x, y, depth: this.seatPosition.y + 0.2, facing: 'down', lean: reach * 1.5,
        hands: [-1, 1].map((side) => ({ x: x + side * 5, y: y - reach * 10 })),
        feet: [-1, 1].map((side) => ({ x: x + side * 3, y: y + 6 - reach * 2 })),
      });
    }
    this.scene.player.body.reset(x, y);
  }

  advance(delta, input) {
    this.elapsed += delta;
    if (this.phase === 'jump' && this.elapsed >= 420) {
      this.phase = 'ride';
      this.elapsed = 0;
      this.scene.ui.showInteraction('Q · Раскручиваться   E · Слезть');
    } else if (this.phase === 'ride' || this.phase === 'brake') {
      if (this.phase === 'ride') {
        for (let i = 0; i < input.action; i += 1) {
          this.presses += 1;
          pushCarousel(this.motion);
        }
      }
      if (input.interact && this.phase === 'ride') {
        this.phase = 'brake';
        this.scene.ui.showInteraction('');
      }
      advanceCarouselMotion(this.motion, delta, this.phase === 'brake');
      if (this.phase === 'brake' && this.motion.speed < 0.16) {
        this.motion.speed = 0;
        this.phase = 'dismount';
        this.elapsed = 0;
        // Return to the same clear approach point instead of stepping through
        // an adjacent object or the solid carousel platform.
      }
    } else if (this.phase === 'dismount' && this.elapsed >= 420) {
      if (this.reachedMotionLines) this.scene.startDizziness();
      return true;
    }
    this.draw();
    return false;
  }

  snapshot() {
    return { kind: 'carousel', id: this.target.prop.id, seat: this.target.seat, phase: this.phase,
      angle: this.motion.angle, speed: this.motion.speed, presses: this.presses,
      motionLines: this.motion.speed >= MOTION_LINES_SPEED, seatPosition: { x: this.seatPosition.x, y: this.seatPosition.y } };
  }

  destroy() {
    this.pose.destroy();
  }
}
