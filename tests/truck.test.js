import assert from 'node:assert/strict';
import test from 'node:test';
import { yard, stairwell } from '../src/world/locations.js';
import { findTruckDoor, truckSeat } from '../src/world/truck.js';

test('truck entry is restricted to the lower-right door and the seat is in the cab', () => {
  const truck = yard.props.find(({ kind }) => kind === 'truck');
  assert.ok(truck);
  assert.equal(findTruckDoor(yard, { x: truck.x + 48, y: truck.y - 22 }), truck);
  for (const position of [
    { x: truck.x - 48, y: truck.y - 22 },
    { x: truck.x + 48, y: truck.y - 70 },
    { x: truck.x + 48, y: truck.y + 8 },
    { x: truck.x + 80, y: truck.y - 22 },
  ]) assert.equal(findTruckDoor(yard, position), undefined);
  assert.equal(findTruckDoor(stairwell, { x: 748, y: 914 }), undefined);
  assert.deepEqual(truckSeat(truck), { x: 715, y: 919 });
});
