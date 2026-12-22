import assert from 'node:assert/strict';
import test from 'node:test';
import { advancePullupMotion, createPullupMotion, PULLUP_LIMIT } from '../src/world/pullup-motion.js';

test('each repetition takes n+1 presses, raises smoothly, and stops after six repetitions', () => {
  const motion = createPullupMotion();
  for (let n = 1; n <= PULLUP_LIMIT; n += 1) {
    for (let press = 1; press <= n + 1; press += 1) {
      const previous = motion.height;
      advancePullupMotion(motion, 0, 1);
      assert.equal(motion.target, press / (n + 1));
      assert.equal(motion.height, previous);
      advancePullupMotion(motion, 90);
      assert.ok(motion.height > previous && motion.height < motion.target);
      advancePullupMotion(motion, 90);
      assert.equal(motion.height, motion.target);
    }
    assert.equal(motion.phase, 'lower');
    advancePullupMotion(motion, 360);
    assert.equal(motion.reps, n);
    assert.equal(motion.height, 0);
  }
  advancePullupMotion(motion, 100, 20);
  assert.equal(motion.reps, 6);
  assert.equal(motion.height, 0);
  assert.equal(motion.target, 0);
});

test('rapid taps accumulate instead of resetting progress or skipping the descent', () => {
  const motion = createPullupMotion();
  advancePullupMotion(motion, 0, 2);
  assert.equal(motion.target, 1);
  advancePullupMotion(motion, 90, 1);
  assert.equal(motion.height, 0.5);
  assert.equal(motion.queued, 1);
  advancePullupMotion(motion, 90);
  assert.equal(motion.phase, 'lower');
  advancePullupMotion(motion, 360);
  assert.equal(motion.reps, 1);
  assert.equal(motion.target, 1 / 3);
});
