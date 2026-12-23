export const PULLUP_LIMIT = 6;
const RISE_TIME = 180;
const LOWER_TIME = 360;
const RECOVERY_INTERVAL = 30_000;
const REST_TIME = 60_000;

export function createPullupFatigue() {
  return { reps: 0, recovery: RECOVERY_INTERVAL, rest: 0 };
}

export function advancePullupFatigue(fatigue, delta) {
  const resting = Math.min(delta, fatigue.rest);
  fatigue.rest -= resting;
  fatigue.recovery -= delta - resting;
  while (fatigue.recovery <= 0) {
    fatigue.reps = Math.max(0, fatigue.reps - 1);
    fatigue.recovery += RECOVERY_INTERVAL;
  }
}

export function restAfterPullups(fatigue) {
  fatigue.reps = 0;
  fatigue.recovery = RECOVERY_INTERVAL;
  fatigue.rest = REST_TIME;
}

export function createPullupMotion(fatigue = createPullupFatigue()) {
  return { fatigue, presses: 0, queued: 0, height: 0, from: 0, target: 0, elapsed: 0, phase: 'hang' };
}

const smooth = (t) => t * t * (3 - 2 * t);

function setTarget(motion, presses) {
  motion.presses = presses;
  motion.from = motion.height;
  // n is the one-based repetition number. Each tap lifts 1/(n+1).
  motion.target = Math.min(1, presses / (motion.fatigue.reps + 2));
  motion.elapsed = 0;
  motion.phase = 'pull';
}

export function advancePullupMotion(motion, delta, presses = 0) {
  if (motion.phase === 'pull') {
    motion.elapsed = Math.min(RISE_TIME, motion.elapsed + delta);
    motion.height = motion.from + (motion.target - motion.from) * smooth(motion.elapsed / RISE_TIME);
    if (motion.elapsed === RISE_TIME && motion.target === 1) {
      motion.phase = 'lower';
      motion.elapsed = 0;
    }
  } else if (motion.phase === 'lower') {
    motion.elapsed = Math.min(LOWER_TIME, motion.elapsed + delta);
    motion.height = 1 - smooth(motion.elapsed / LOWER_TIME);
    if (motion.elapsed === LOWER_TIME) {
      motion.fatigue.reps += 1;
      motion.presses = 0;
      motion.target = 0;
      motion.phase = 'hang';
      const queued = motion.queued;
      motion.queued = 0;
      if (queued && motion.fatigue.reps < PULLUP_LIMIT) setTarget(motion, queued);
    }
  }
  for (let i = 0; i < presses && motion.fatigue.reps < PULLUP_LIMIT; i += 1) {
    if (motion.target === 1) {
      if (motion.fatigue.reps < PULLUP_LIMIT - 1) motion.queued = Math.min(motion.fatigue.reps + 3, motion.queued + 1);
    } else {
      setTarget(motion, motion.presses + 1);
    }
  }
  return motion;
}
