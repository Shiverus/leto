export const SWING_GRAVITY = 5.5;
const TORQUE = 1.7;
const DRAG = 0.28;
const MAX_SPEED = 5.8;

export function wrappedAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// Semi-implicit integration in small steps keeps the pendulum stable at
// different frame rates. Positive torque swings toward the camera.
export function advanceSwingMotion(motion, vertical, delta, braking = false) {
  let remaining = delta / 1000;
  while (remaining > 0) {
    const dt = Math.min(remaining, 1 / 120);
    const angle = wrappedAngle(motion.angle);
    const acceleration = braking
      ? -9 * angle - 5 * motion.velocity
      : -SWING_GRAVITY * Math.sin(angle) - DRAG * motion.velocity + vertical * TORQUE;
    motion.velocity = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, motion.velocity + acceleration * dt));
    motion.angle += motion.velocity * dt;
    remaining -= dt;
  }
  return motion;
}

export function swingProjection(angle) {
  // The swing rotates in a vertical plane perpendicular to the camera.
  return { height: Math.cos(angle), depth: Math.sin(angle), verticalScale: Math.cos(angle) + 0.36 * Math.sin(angle) };
}
