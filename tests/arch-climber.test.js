import assert from 'node:assert/strict';
import test from 'node:test';
import { archPose, ARM_SEGMENT } from '../src/game/arch-climber.js';
import { yard } from '../src/world/locations.js';

test('both arm segments keep their length throughout jumps, traversals in both directions, and drops', () => {
  const prop = yard.props.find(({ id }) => id === 'arch-climber');
  const exit = { x: prop.x, y: prop.y + 8 };
  function check(pose) {
    for (let i = 0; i < 2; i += 1) {
      const { x, y } = pose.elbows[i];
      assert.ok(Math.abs(Math.hypot(x - pose.shoulders[i].x, y - pose.shoulders[i].y) - ARM_SEGMENT) < 1e-7);
      assert.ok(Math.abs(Math.hypot(x - pose.hands[i].x, y - pose.hands[i].y) - ARM_SEGMENT) < 1e-7);
    }
  }
  for (let rung = 0; rung < 4; rung += 1) {
    for (let elapsed = 0; elapsed <= 500; elapsed += 5) {
      check(archPose(prop, rung, rung, 'jump', elapsed, exit));
      check(archPose(prop, rung, rung, 'drop', elapsed, exit));
      for (const next of [rung - 1, rung + 1].filter((index) => index >= 0 && index <= 3)) {
        check(archPose(prop, rung, next, 'move', elapsed, exit));
      }
    }
  }
});
