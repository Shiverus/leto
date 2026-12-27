import assert from 'node:assert/strict';
import test from 'node:test';
import { ARM_SEGMENT, LEG_SEGMENT, boyPoseJoints } from '../src/game/boy-pose.js';
import { advanceIdleClock, IDLE_ACTION_DURATION, idleActionPose, IDLE_WAIT, standingVariant } from '../src/game/hero-idle.js';

test('a minute of standing starts one twenty-second idle action before the next minute', () => {
  const start = { elapsed: 0, action: null };
  const waiting = advanceIdleClock(start, IDLE_WAIT - 1);
  assert.deepEqual(waiting, { elapsed: 59_999, action: null });

  let draws = 0;
  const random = () => {
    draws += 1;
    return 0;
  };
  const begin = advanceIdleClock(waiting, 1, random);
  assert.deepEqual(begin, { elapsed: 60_000, action: 'yawn' });
  const ending = advanceIdleClock(begin, IDLE_ACTION_DURATION - 1, random);
  assert.deepEqual(ending, { elapsed: 79_999, action: 'yawn' });
  assert.equal(draws, 1);
  const resting = advanceIdleClock(ending, 1, random);
  assert.deepEqual(resting, start);
  assert.equal(advanceIdleClock(resting, IDLE_WAIT - 1).action, null);
  assert.deepEqual(advanceIdleClock(ending, 18), { elapsed: 17, action: null });
});

test('all five idle actions keep the original joint lengths', () => {
  const position = { x: 100, y: 120 };
  const names = new Set();
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8);

  for (let slot = 0; slot < 5; slot += 1) {
    const { action } = advanceIdleClock({ elapsed: 59_999, action: null }, 1, () => (slot + 0.5) / 5);
    names.add(action);
    const poses = [];
    for (let time = 1000; time < 20_000; time += 350) {
      const pose = idleActionPose(action, time, position, 'left', true);
      if (!pose) continue;
      poses.push(pose);
      const rig = boyPoseJoints(pose);
      near(distance(rig.hip, rig.shoulder), 7);
      for (let i = 0; i < 2; i += 1) {
        near(distance(rig.shoulders[i], rig.elbows[i]), ARM_SEGMENT);
        near(distance(rig.elbows[i], rig.hands[i]), ARM_SEGMENT);
        near(distance(rig.hips[i], rig.knees[i]), LEG_SEGMENT);
        near(distance(rig.knees[i], rig.feet[i]), LEG_SEGMENT);
      }
      assert.equal(pose.stick, true);
    }
    assert.ok(poses.length > 20);
  }
  assert.deepEqual([...names], ['yawn', 'scuff', 'dance', 'stretch', 'lookAround']);
});

test('standing breathing and blinking run independently, with no eyelids from behind', () => {
  assert.equal(standingVariant(0, 'down'), 0);
  assert.equal(standingVariant(1500, 'up'), 1);
  assert.equal(standingVariant(3900, 'left'), 2);
  assert.equal(standingVariant(8630, 'right'), 3);
  assert.equal(standingVariant(8630, 'up'), 1);
  assert.equal(standingVariant(3990, 'down'), 0);
});
