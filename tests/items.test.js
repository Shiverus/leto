import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEMS, createInventoryState } from '../src/game/items.js';
import { findItemCoupling, resolveItemAction } from '../src/game/item-actions.js';
import { yard, stairwell } from '../src/world/locations.js';
import { rugReactionInterval } from '../src/world/rug.js';

test('item flags, initial equipment and consumption are consistent', () => {
  for (const item of Object.values(ITEMS)) {
    assert.ok([0, 1].includes(item.equipable));
    assert.ok([0, 1].includes(item.coupling));
    assert.ok(!(item.equipable && item.coupling));
  }
  const inventory = createInventoryState(['stick', 'shovel', 'sandwich']);
  assert.equal(inventory.isEquipped('stick'), false);
  assert.equal(inventory.toggleEquipment('shovel'), false);
  assert.equal(inventory.toggleEquipment('stick'), true);
  assert.equal(inventory.isEquipped('stick'), true);
  assert.equal(inventory.toggleEquipment('stick'), false);
  assert.equal(inventory.isEquipped('stick'), false);
  const messages = [];
  let finishEating;
  const scene = { location: stairwell, player: stairwell.spawn, canBeginEating: () => true, beginEating: (done) => { finishEating = done; } };
  const use = resolveItemAction(ITEMS.sandwich, scene, inventory, (text) => messages.push(text));
  assert.equal(typeof use, 'function');
  use();
  assert.equal(inventory.itemAt(2), ITEMS.sandwich);
  finishEating();
  assert.equal(inventory.itemAt(2), undefined);
  assert.deepEqual(messages, ['Бутерброд съеден']);
});

test('the shovel can interact with either sandbox only within reach', () => {
  const inventory = createInventoryState(['shovel']);
  const messages = [];
  for (const sandbox of yard.props.filter((prop) => prop.kind === 'sandbox')) {
    const player = { x: sandbox.x, y: sandbox.y + 15 };
    assert.equal(findItemCoupling(ITEMS.shovel, player, yard).target.id, sandbox.id);
    // The north side is also reachable even though the sprite anchor is on its south side.
    const north = { x: sandbox.x, y: sandbox.y - sandbox.footprint[1] - 10 };
    assert.equal(findItemCoupling(ITEMS.shovel, north, yard).target.id, sandbox.id);
    const use = resolveItemAction(ITEMS.shovel, { location: yard, player }, inventory, (text) => messages.push(text));
    use();
    assert.equal(inventory.itemAt(0), ITEMS.shovel);
  }
  assert.equal(resolveItemAction(ITEMS.shovel, { location: yard, player: yard.spawn }, inventory, () => {}), null);
  assert.equal(resolveItemAction(ITEMS.shovel, { location: stairwell, player: stairwell.spawn }, inventory, () => {}), null);
  assert.deepEqual(messages, ['можно лепить куличики', 'можно лепить куличики']);
});

test('the spade is used on the rug while the toy shovel retains its sandbox action', () => {
  const rug = yard.props.find(({ kind }) => kind === 'rug');
  const player = { x: rug.x, y: rug.y + 15 };
  const inventory = createInventoryState(['spade', 'shovel']);
  let beaten;
  const scene = { location: yard, player, canBeatRug: () => true, beginRugBeating: (target) => { beaten = target; } };
  assert.equal(findItemCoupling(ITEMS.shovel, player, yard), undefined);
  resolveItemAction(ITEMS.spade, scene, inventory, () => {})();
  assert.equal(beaten, rug);
  assert.equal(resolveItemAction(ITEMS.spade, { ...scene, player: yard.spawn }, inventory, () => {}), null);
  assert.equal(resolveItemAction(ITEMS.spade, { ...scene, canBeatRug: () => false }, inventory, () => {}), null);
  assert.equal(inventory.itemAt(0), ITEMS.spade);
  assert.equal(rugReactionInterval('stick', () => 0), 5);
  assert.equal(rugReactionInterval('stick', () => 0.99), 8);
  assert.equal(rugReactionInterval('spade', () => 0), 3);
  assert.equal(rugReactionInterval('spade', () => 0.99), 6);
});
