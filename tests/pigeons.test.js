import assert from 'node:assert/strict';
import test from 'node:test';
import { pigeonRoute } from '../src/world/pigeons.js';

test('a pigeon checks its full footprint throughout a flight or walking route', () => {
  const prop = { id: 'bird', footprint: [12, 6] };
  const location = {
    size: { width: 100, height: 100 },
    solids: [{ id: 'wall', x: 40, y: 10, width: 3, height: 60 }],
  };
  const start = { x: 20, y: 30 };
  const player = { x: 20, y: 70 };
  assert.deepEqual(pigeonRoute(location, prop, start, 0, 60, player), { x: 34, y: 30 });
  assert.deepEqual(pigeonRoute(location, prop, start, Math.PI, 60, player), { x: 6, y: 30 });
  const south = pigeonRoute(location, prop, start, Math.PI / 2, 60, player);
  assert.ok(Math.abs(south.x - 20) < 1e-8);
  assert.equal(south.y, 63);
});
