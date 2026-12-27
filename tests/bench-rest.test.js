import assert from 'node:assert/strict';
import test from 'node:test';
import { benchPose } from '../src/game/bench-rest.js';
import { ARM_SEGMENT } from '../src/game/boy-pose.js';
import { yard } from '../src/world/locations.js';
import { findYardObject } from '../src/world/yard-objects.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('bench hops preserve limb lengths and draw the boy in front of the bench throughout the action', () => {
  for (const side of [1, -1]) {
    const prop = yard.props.find(({ kind }) => kind === (side === 1 ? 'bench-left' : 'bench-right'));
    const exit = { x: prop.x + side * 23, y: prop.y - 16 };
    const target = findYardObject(yard, exit, new Set());
    const start = benchPose(target, exit, 'jump', 0);
    const apex = benchPose(target, exit, 'jump', 220);
    const rest = benchPose(target, exit, 'rest', 0);
    const breathing = benchPose(target, exit, 'rest', 1100);
    const end = benchPose(target, exit, 'dismount', 320);

    assert.deepEqual(start.ground, exit);
    assert.ok(apex.y < Math.min(start.y, rest.y) - 8);
    assert.ok(rest.feet.every((foot) => rest.ground.y - foot.y > 5));
    assert.deepEqual(breathing.feet, rest.feet);
    assert.notEqual(breathing.lean, rest.lean);
    assert.deepEqual(end.ground, exit);

    for (const phase of ['jump', 'rest', 'dismount']) {
      for (let elapsed = 0; elapsed <= 1100; elapsed += 20) {
        const pose = benchPose(target, exit, phase, elapsed);
        assert.ok(pose.depth > prop.y, `${prop.kind}: ${phase} at ${elapsed} ms`);
        for (const [index, knee] of pose.knees.entries()) {
          const hip = { x: pose.x + (index * 2 - 1) * 2, y: pose.y + 1 };
          assert.ok(Math.abs(distance(hip, knee) - 2.5) < 1e-8);
          assert.ok(Math.abs(distance(knee, pose.feet[index]) - 2.5) < 1e-8);
          assert.ok(Math.abs(distance(pose.shoulders[index], pose.elbows[index]) - ARM_SEGMENT) < 1e-8);
          assert.ok(Math.abs(distance(pose.elbows[index], pose.hands[index]) - ARM_SEGMENT) < 1e-8);
        }
      }
    }
  }
});
