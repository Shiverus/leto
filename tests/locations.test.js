import assert from 'node:assert/strict';
import test from 'node:test';
import { canInteract, getMovement, locations, PLAYER_SPEED, VIEW } from '../src/world/locations.js';

test('diagonal movement has the same speed as axis-aligned movement', () => {
  assert.deepEqual(getMovement(0, 0), { x: 0, y: 0 });
  assert.deepEqual(getMovement(1, 0), { x: PLAYER_SPEED, y: 0 });
  const diagonal = getMovement(-1, 1);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - PLAYER_SPEED) < 1e-9);
});

test('location spawns and entrance links are valid', () => {
  const byKey = new Map(locations.map((location) => [location.key, location]));
  for (const { key, size, spawn, solids, trigger } of locations) {
    assert.ok(size.width >= VIEW.width && size.height >= VIEW.height, key);
    assert.ok(!canInteract(spawn, trigger), `${key}: initial spawn stands outside the door zone`);
    const target = byKey.get(trigger.target);
    assert.ok(target, key);
    assert.equal(target.trigger.target, key);
    assert.ok(trigger.targetSpawn.x > 0 && trigger.targetSpawn.x < target.size.width, key);
    assert.ok(trigger.targetSpawn.y > 0 && trigger.targetSpawn.y < target.size.height, key);
    for (const solid of solids) {
      assert.ok(solid.x >= 0 && solid.y >= 0, `${key}: ${solid.id}`);
      assert.ok(solid.x + solid.width <= size.width && solid.y + solid.height <= size.height);
    }
    for (const solid of target.solids) {
      const { x, y } = trigger.targetSpawn;
      const blocked = x > solid.x && x < solid.x + solid.width
        && y > solid.y && y < solid.y + solid.height;
      assert.ok(!blocked, `${key} → ${target.key}: spawn inside ${solid.id}`);
    }
  }
});
