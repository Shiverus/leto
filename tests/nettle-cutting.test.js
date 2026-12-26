import assert from 'node:assert/strict';
import test from 'node:test';
import { activeSolids, isNettleCut, resetCutNettles } from '../src/world/locations.js';
import { nettleStage, strikeNettle } from '../src/world/nettle-cutting.js';

test('a bush takes three to six hits, changing frame and reducing its footprint after each hit', () => {
  const solid = { id: 'bush', x: 80, y: 40, width: 48, height: 22 };
  const location = { solids: [solid] };
  for (const required of [3, 4, 5, 6]) {
    resetCutNettles();
    let previousStage = 0;
    let previousWidth = solid.width;
    let rolls = 0;
    for (let hits = 1; hits <= required; hits += 1) {
      const damage = strikeNettle(solid.id, () => {
        rolls += 1;
        return (required - 3 + 0.5) / 4;
      });
      assert.deepEqual(damage, { hits, required });
      const stage = nettleStage(solid.id);
      assert.ok(stage > previousStage);
      previousStage = stage;
      if (hits < required) {
        const [current] = activeSolids(location);
        assert.ok(current.width < previousWidth);
        assert.equal(current.x + current.width / 2, solid.x + solid.width / 2);
        assert.equal(current.y + current.height, solid.y + solid.height);
        previousWidth = current.width;
      }
    }
    assert.equal(rolls, 1);
    assert.ok(isNettleCut(solid.id));
    assert.deepEqual(activeSolids(location), []);
  }
  resetCutNettles();
});
