// Double the visible angular speed while preserving the established
// cadence of 100 taps per minute and five seconds of coasting.
const SPEED_MULTIPLIER = 2;
export const MOTION_LINES_SPEED = 4.2 * SPEED_MULTIPLIER;
const MAX_SPEED = 5.1 * SPEED_MULTIPLIER;
const IMPULSE = 0.095 * SPEED_MULTIPLIER;
const ACCELERATION_FACTOR = 0.2 / SPEED_MULTIPLIER;
const DRAG = 0.16 * SPEED_MULTIPLIER;

export function pushCarousel(motion) {
  motion.speed = Math.min(MAX_SPEED, motion.speed + IMPULSE * Math.exp(ACCELERATION_FACTOR * motion.speed));
}

export function advanceCarouselMotion(motion, delta, braking = false) {
  let remaining = delta / 1000;
  while (remaining > 0) {
    const dt = Math.min(remaining, 1 / 120);
    const drag = DRAG + (braking ? 1.9 * SPEED_MULTIPLIER : 0);
    motion.speed = Math.max(0, motion.speed - drag * Math.log1p(motion.speed / SPEED_MULTIPLIER) * dt);
    if (motion.speed < 0.005 * SPEED_MULTIPLIER) motion.speed = 0;
    motion.angle = (motion.angle + motion.speed * dt) % (2 * Math.PI);
    remaining -= dt;
  }
}

export function carouselSeat(prop, angle, index) {
  const a = Math.PI / 2 + angle + index * Math.PI / 3;
  return { x: prop.x + Math.cos(a) * 31, y: prop.y - 22 + Math.sin(a) * 15, angle: a };
}
