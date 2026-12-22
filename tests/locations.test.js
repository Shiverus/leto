import assert from 'node:assert/strict';
import test from 'node:test';
import { canInteract, getMovement, locations, PLAYER_SPEED, VIEW, yard } from '../src/world/locations.js';

test('diagonal movement has the same speed as axis-aligned movement', () => {
  assert.equal(PLAYER_SPEED, 78 * 1.5);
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

test('the courtyard contains the planned equipment and vegetation', () => {
  const { x, y, width, height } = yard.courtyard;
  const inside = yard.props.filter((prop) => (
    prop.x >= x && prop.x <= x + width && prop.y >= y && prop.y <= y + height
  ));
  const expected = {
    chess: 1, cellar: 1, pullups: 2, climber: 3, sandbox: 2, slide: 2,
    carousel: 2, loft: 1, 'power-shed': 1, rug: 1, laundry: 1, swing: 1,
    tyres: 2, tree: 8, lilac: 5, 'bird-cherry': 6, 'flower-garden': 1,
  };
  for (const [kind, count] of Object.entries(expected)) {
    assert.equal(inside.filter((prop) => prop.kind === kind).length, count, kind);
  }
});

test('all placed yard objects have a footprint or compound car collision', () => {
  for (const prop of yard.props) {
    if (prop.id === 'zhiguli') {
      assert.equal(yard.solids.filter(({ id }) => id.startsWith('zhiguli-')).length, 5);
      continue;
    }
    const [width, height] = prop.footprint;
    assert.ok(width > 0 && height > 0, prop.id);
    assert.deepEqual(yard.solids.find(({ id }) => id === prop.id), {
      id: prop.id, x: prop.x - width / 2, y: prop.y - height, width, height,
    });
  }
});

test('the ring and hidden passage are connected while the outer edges stay closed', () => {
  const step = 4;
  // Sample positions of the player's 10 × 7 foot-aligned physics body.
  const columns = Math.floor((yard.size.width - 10) / step) + 1;
  const rows = Math.floor((yard.size.height - 7) / step) + 1;
  const cells = new Uint8Array(columns * rows);
  const indexOf = (x, y) => Math.round((y - 7) / step) * columns + Math.round((x - 5) / step);
  for (let row = 0; row < rows; row += 1) {
    const y = 7 + row * step;
    for (let column = 0; column < columns; column += 1) {
      const x = 5 + column * step;
      const blocked = yard.solids.some((solid) => (
        x + 5 > solid.x && x - 5 < solid.x + solid.width
        && y > solid.y && y - 7 < solid.y + solid.height
      ));
      cells[row * columns + column] = blocked ? 0 : 1;
    }
  }

  const start = indexOf(yard.spawn.x, yard.spawn.y);
  assert.equal(cells[start], 1);
  const queue = [start];
  cells[start] = 2;
  for (let i = 0; i < queue.length; i += 1) {
    const index = queue[i];
    const column = index % columns;
    const row = Math.floor(index / columns);
    for (const [nx, ny] of [[column - 1, row], [column + 1, row], [column, row - 1], [column, row + 1]]) {
      const next = ny * columns + nx;
      if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && cells[next] === 1) {
        cells[next] = 2;
        queue.push(next);
      }
    }
  }

  for (const [x, y] of [[1300, 358], [1715, 700], [1300, 1189], [785, 700], [100, 350], [717, 673], [400, 675]]) {
    assert.equal(cells[indexOf(x, y)], 2, `${x}, ${y}`);
  }
  for (const [x, y] of [[400, 1000], [1250, 1310], [200, 60]]) {
    assert.notEqual(cells[indexOf(x, y)], 2, `${x}, ${y}`);
  }
});
