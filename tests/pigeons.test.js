import assert from 'node:assert/strict';
import test from 'node:test';
import { pigeonRoute, planPigeonFlight, pigeonFlightFrame, loftInView } from '../src/world/pigeons.js';
import { yard } from '../src/world/locations.js';

test('a pigeon checks its full footprint throughout a walking route', () => {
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

test('each refuge is clear and birds only travel horizontally above the trees', () => {
  const pigeons = yard.props.filter(({ kind }) => kind === 'pigeon');
  for (const [index, prop] of pigeons.entries()) {
    const flight = planPigeonFlight(prop, prop.refuge, index);
    const { x, y } = prop.refuge;
    assert.ok(x < 40 && y > 1280);
    assert.ok(!yard.solids.some((solid) => x - 6 < solid.x + solid.width
      && x + 6 > solid.x && y - 6 < solid.y + solid.height && y > solid.y));
    let prev = { x: prop.x, y: prop.y, altitude: 0 };
    for (;;) {
      const next = pigeonFlightFrame(flight, 16);
      if (Math.hypot(next.x - prev.x, next.y - prev.y) > 0.001) {
        assert.ok(next.altitude >= 160 && prev.altitude >= 160);
      }
      if (next.done) {
        assert.equal(next.x, x);
        assert.equal(next.y, y);
        assert.equal(next.altitude, 0);
        break;
      }
      prev = next;
    }
  }
});

test('birds wait until all of the loft has left the camera', () => {
  const loft = { x: 859, y: 909, displayWidth: 110, displayHeight: 123 };
  const camera = { scrollX: 818, scrollY: 982, width: 384, height: 216 };
  assert.equal(loftInView(loft, camera), true);
  assert.equal(loftInView(loft, { ...camera, scrollX: 970 }), false);
});
