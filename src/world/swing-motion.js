export const SWING_GRAVITY = 5.5;
const TORQUE = 1.3;
const DRAG = 0.28;
const MAX_SPEED = 5.8;
export const SWING_TURN_LIMIT = 5;
export const DIZZINESS_DURATION = 15_000;

export function createSwingMotion() {
  return { angle: 0, velocity: 0, turns: 0, turnStart: 0, turnDirection: 0 };
}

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
    const direction = Math.sign(motion.velocity);
    if (!braking && direction && direction !== motion.turnDirection) {
      motion.turnDirection = direction;
      motion.turnStart = motion.angle;
      motion.turns = 0;
    }
    motion.angle += motion.velocity * dt;
    if (!braking) motion.turns = Math.floor(Math.abs(motion.angle - motion.turnStart) / (2 * Math.PI));
    remaining -= dt;
  }
  return motion;
}

function dizzinessSway(remaining) {
  if (remaining <= 0) return 0;
  const elapsed = DIZZINESS_DURATION - remaining;
  return Math.sin(elapsed / 220) * Math.min(1, remaining / 500);
}

export function dizzyCameraRoll(remaining) {
  return dizzinessSway(remaining) * Math.PI / 60;
}

export function dizzyMovement(velocity, remaining) {
  if (remaining <= 0) return velocity;
  const angle = dizzinessSway(remaining) * 0.38;
  return {
    x: velocity.x * Math.cos(angle) - velocity.y * Math.sin(angle),
    y: velocity.x * Math.sin(angle) + velocity.y * Math.cos(angle),
  };
}

export function swingProjection(angle) {
  // A slightly oblique view separates the forward and backward paths on
  // screen. The projected radial vector also gives the rider's orientation.
  const depth = Math.sin(angle);
  const x = depth * 19;
  const y = Math.cos(angle) * 36 + depth * 14;
  return { x, y, depth, rotation: Math.atan2(-x, y), scale: Math.hypot(x, y) / 36 };
}
