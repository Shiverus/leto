import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceCarouselMotion, carouselSeat, MOTION_LINES_SPEED, pushCarousel } from '../src/world/carousel-motion.js';

function pump(count, interval) {
  const motion = { angle: 0, speed: 0 };
  for (let i = 0; i < count; i += 1) {
    pushCarousel(motion);
    advanceCarouselMotion(motion, interval);
  }
  return motion;
}

test('a hundred taps per minute reach the doubled 8.4 rad/s threshold and drag drops below it in five seconds', () => {
  assert.equal(MOTION_LINES_SPEED, 8.4);
  const motion = pump(100, 600);
  assert.ok(motion.speed >= MOTION_LINES_SPEED, motion.speed);
  advanceCarouselMotion(motion, 5000);
  assert.ok(motion.speed < MOTION_LINES_SPEED, motion.speed);
  assert.ok(motion.speed > 0);
});

test('slow presses cannot build fast rotation and the impulse grows with speed', () => {
  assert.ok(pump(60, 1000).speed < MOTION_LINES_SPEED / 2);
  const slow = { speed: 0 };
  const fast = { speed: 3 };
  pushCarousel(slow);
  pushCarousel(fast);
  assert.ok(fast.speed - 3 > slow.speed);
});

test('seat positions rotate around the same center with no radial drift', () => {
  const prop = { x: 500, y: 400 };
  for (let seat = 0; seat < 6; seat += 1) {
    for (const angle of [0, 0.2, Math.PI / 2, Math.PI, Math.PI * 2]) {
      const pos = carouselSeat(prop, angle, seat);
      const radius = ((pos.x - prop.x) / 31) ** 2 + ((pos.y - prop.y + 22) / 15) ** 2;
      assert.ok(Math.abs(radius - 1) < 1e-10);
    }
  }
});


test('the angular speed in the animation is measured in actual radians per second', () => {
  const motion = { angle: 0, speed: MOTION_LINES_SPEED };
  advanceCarouselMotion(motion, 100);
  assert.ok(motion.angle > 0.82 && motion.angle < 0.84);
  assert.ok(motion.speed < MOTION_LINES_SPEED);
});
