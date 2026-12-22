import assert from 'node:assert/strict';
import test from 'node:test';
import { ballFlightFrame, findBallKick, planBallFlight } from '../src/world/ball.js';
import { setBallPosition } from '../src/world/locations.js';

const ball = { id: 'test-ball', kind: 'ball', x: 100, y: 100, footprint: [12, 10] };
const rect = { id: ball.id, x: 94, y: 90, width: 12, height: 10 };
const location = { props: [ball], solids: [rect], ballArea: { x: 60, y: 65, width: 85, height: 70 } };

test('the ball can be kicked forwards and backwards in all directions, but not sideways or from afar', () => {
  for (const [player, forward, backward] of [
    [{ x: 83, y: 98 }, 'right', 'left'], [{ x: 117, y: 98 }, 'left', 'right'],
    [{ x: 100, y: 79 }, 'down', 'up'], [{ x: 100, y: 111 }, 'up', 'down'],
  ]) {
    assert.equal(findBallKick(location, player, forward).heel, false);
    const back = findBallKick(location, player, backward);
    assert.equal(back.heel, true);
    assert.equal(back.launchDirection, forward);
    assert.equal(findBallKick(location, player, forward === 'right' || forward === 'left' ? 'up' : 'right'), undefined);
  }
  assert.equal(findBallKick(location, { x: 60, y: 98 }, 'right'), undefined);
  assert.equal(findBallKick(location, { x: 83, y: 98 }, 'right', new Map([[ball.id, {}]])), undefined);
  const blocked = { ...location, solids: [rect, { id: 'wall', x: 86, y: 90, width: 3, height: 10 }] };
  assert.equal(findBallKick(blocked, { x: 83, y: 98 }, 'right'), undefined);
});

test('ball travel stays in the goal area, stops before obstacles and lands at ground level', () => {
  const obstacle = { id: 'wall', x: 120, y: 90, width: 10, height: 12 };
  const flight = planBallFlight({ ...location, solids: [rect, obstacle] }, ball, 'right');
  assert.deepEqual(flight.end, { x: 114, y: 100 });
  const middle = ballFlightFrame(flight, 150);
  assert.ok(middle.x > ball.x && middle.x < flight.end.x && middle.lift > 0);
  const end = ballFlightFrame(flight, 400);
  assert.equal(end.done, true);
  assert.ok(Math.abs(end.lift) < 1e-8);
  assert.equal(end.x, flight.end.x);
  const bounded = planBallFlight(location, ball, 'right');
  assert.equal(bounded.end.x, 139);
  setBallPosition(ball.id, bounded.end);
  assert.equal(planBallFlight(location, ball, 'right').end.x, 139);
});
