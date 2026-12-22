import assert from 'node:assert/strict';
import test from 'node:test';
import { findNettleTarget } from '../src/world/interaction.js';
import { cutNettle, resetCutNettles } from '../src/world/locations.js';

const player = { x: 50, y: 50 };
const nettle = (id, x, y) => ({ id, x, y, width: 10, height: 10 });
const near = nettle('near', 59, 43);
const far = nettle('far', 69, 43);
const behind = nettle('behind', 28, 43);
const makeLocation = (...solids) => ({
  solids,
  props: solids.filter(({ id }) => id !== 'blocker').map(({ id }) => ({ id, cuttable: true })),
});

test('nettle cutting requires equipment, reach, facing and an unobstructed line', () => {
  const location = makeLocation(near, far, behind);
  assert.equal(findNettleTarget(location, player, 'right', false), undefined);
  assert.equal(findNettleTarget(location, player, 'up', true), undefined);
  assert.equal(findNettleTarget(location, { x: 0, y: 50 }, 'right', true), undefined);
  assert.equal(findNettleTarget(location, player, 'right', true).id, 'near');
  assert.equal(findNettleTarget(location, { x: 43, y: 50 }, 'left', true).id, 'behind');
  const blocked = makeLocation(near, far, { id: 'blocker', x: 54, y: 42, width: 4, height: 10 });
  assert.equal(findNettleTarget(blocked, player, 'right', true), undefined);
  const equalEdge = makeLocation(near, { ...near, id: 'blocker' });
  assert.equal(findNettleTarget(equalEdge, player, 'right', true), undefined);
  cutNettle('near');
  assert.equal(findNettleTarget(location, player, 'right', true).id, 'far');
  resetCutNettles();
});

test('nettle selection works from all four sides of its footprint', () => {
  const centre = nettle('centre', 45, 45);
  const location = makeLocation(centre);
  for (const [direction, origin] of [
    ['right', { x: 35, y: 53 }], ['left', { x: 65, y: 53 }],
    ['up', { x: 50, y: 65 }], ['down', { x: 50, y: 38 }],
  ]) {
    assert.equal(findNettleTarget(location, origin, direction, true).id, 'centre');
  }
});
