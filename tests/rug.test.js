import assert from 'node:assert/strict';
import test from 'node:test';
import { YardRug } from '../src/world/rug.js';

function loadRug(progress = { cleanliness: 0 }) {
  const prop = { id: 'rug', x: 100, y: 100 };
  const sprite = {
    texture: { key: 'yard-rug' },
    setTexture(key) { this.texture.key = key; },
  };
  const shine = {
    setDepth() { return this; },
    setVisible() { return this; },
  };
  const scene = {
    children: { getByName: () => sprite },
    add: { graphics: () => shine },
  };
  return new YardRug(scene, prop, progress);
}

for (const [tool, needed, increment] of [['stick', 100, 1], ['spade', 10, 10]]) {
  test(`the rug takes exactly ${needed} hits with the ${tool}`, () => {
    const rug = loadRug();
    assert.equal(rug.snapshot().cleanliness, 0);
    for (let hit = 1; hit < needed; hit += 1) {
      rug.hit(tool);
      assert.equal(rug.snapshot().cleanliness, hit * increment);
      assert.equal(rug.clean, false);
    }
    rug.hit(tool);
    assert.equal(rug.clean, true);
    assert.equal(rug.snapshot().cleanliness, 100);
    assert.equal(rug.snapshot().texture, 'yard-rug-clean');
    assert.equal(rug.target({ x: 100, y: 112 }), null);
    rug.hit(tool);
    assert.equal(rug.snapshot().cleanliness, 100);
  });
}

test('stick and spade hits share progress, including the hit that exceeds the threshold', () => {
  const progress = { cleanliness: 0 };
  let rug = loadRug(progress);
  for (let hit = 0; hit < 7; hit += 1) rug.hit('stick');
  for (let hit = 0; hit < 9; hit += 1) rug.hit('spade');
  assert.equal(rug.clean, false);
  assert.equal(rug.snapshot().cleanliness, 97);
  rug = loadRug(progress);
  assert.equal(rug.cleanlinessLabel, 'Чистота 97%');

  rug.hit('spade');
  assert.equal(rug.snapshot().cleanliness, 107);
  assert.equal(rug.cleanlinessLabel, 'Чистота 100%');
  const restored = loadRug(progress);
  assert.equal(restored.clean, true);
  assert.equal(restored.snapshot().texture, 'yard-rug-clean');
});
