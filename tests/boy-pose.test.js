import assert from 'node:assert/strict';
import test from 'node:test';
import { ARM_SEGMENT, LEG_SEGMENT, boyPoseJoints } from '../src/game/boy-pose.js';
import { stickSwingFrame, SWING_DURATION, SWING_IMPACT } from '../src/game/stick-swing.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} differs from ${expected}`);

test('limb lengths and the torso stay fixed as targets move beyond reach or fold back', () => {
  for (const lean of [-4, 0, 4]) {
    for (const facing of ['left', 'right', 'up', 'down']) {
      for (let angle = 0; angle < 2 * Math.PI; angle += 0.05) {
        const swing = Math.sin(angle);
        const reach = Math.cos(angle);
        const pose = boyPoseJoints({ x: 10, y: 10, facing, lean,
          hands: [{ x: 10 + 35 * swing, y: 10 + 35 * reach }, { x: 4, y: 0 }],
          feet: [{ x: 8, y: 11 }, { x: 12 - 16 * reach, y: 10 + 16 * swing }],
        });
        closeTo(distance(pose.hip, pose.shoulder), 7);
        for (let i = 0; i < 2; i += 1) {
          closeTo(distance(pose.shoulders[i], pose.elbows[i]), ARM_SEGMENT);
          closeTo(distance(pose.elbows[i], pose.hands[i]), ARM_SEGMENT);
          closeTo(distance(pose.hips[i], pose.knees[i]), LEG_SEGMENT);
          closeTo(distance(pose.knees[i], pose.feet[i]), LEG_SEGMENT);
        }
      }
    }
  }
  const idle = boyPoseJoints({ x: 10, y: 10 });
  assert.deepEqual(idle.feet, [{ x: 8, y: 16 }, { x: 12, y: 16 }]);
});

test('a nettle strike shifts the torso through the hit in all directions with fixed limb lengths', () => {
  for (const facing of ['left', 'right', 'up', 'down']) {
    const player = { x: 80, y: 110 };
    const windup = boyPoseJoints(stickSwingFrame(player, facing, 139));
    const impact = boyPoseJoints(stickSwingFrame(player, facing, SWING_IMPACT));
    assert.ok(distance(windup.shoulder, impact.shoulder) > 4);
    for (let elapsed = 0; elapsed <= SWING_DURATION; elapsed += 5) {
      const pose = boyPoseJoints(stickSwingFrame(player, facing, elapsed));
      closeTo(distance(pose.hip, pose.shoulder), 7);
      for (let i = 0; i < 2; i += 1) {
        closeTo(distance(pose.shoulders[i], pose.elbows[i]), ARM_SEGMENT);
        closeTo(distance(pose.elbows[i], pose.hands[i]), ARM_SEGMENT);
        closeTo(distance(pose.hips[i], pose.knees[i]), LEG_SEGMENT);
        closeTo(distance(pose.knees[i], pose.feet[i]), LEG_SEGMENT);
      }
    }
  }
});
