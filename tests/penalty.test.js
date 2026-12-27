import assert from 'node:assert/strict';
import test from 'node:test';
import { VIEW, yard } from '../src/world/locations.js';
import { advancePenalty, createPenaltyMatch, penaltyAim, penaltyAimX, penaltyArena, penaltyBallFrame, penaltyPhaseDuration,
  penaltyPower, penaltySector, penaltyShot, PENALTY_TIME } from '../src/world/penalty.js';

const arena = penaltyArena(yard.props.find(({ id }) => id === 'cellar'), VIEW);
const { sectors } = arena;

test('penalty points follow the painted sectors and the largest contact area', () => {
  assert.deepEqual(sectors.map(({ points }) => points), [7, 8, 9, 6, 5, 4, 1, 2, 3]);
  for (const { left, right, top, bottom, points } of sectors) {
    assert.equal(penaltySector(sectors, (left + right) / 2, (top + bottom) / 2).points, points);
  }
  const { right, bottom } = sectors[0];
  assert.equal(penaltySector(sectors, right - 0.5, bottom + 1).points, 6);
  assert.equal(penaltySector(sectors, right + 0.5, bottom - 1).points, 8);
  assert.equal(penaltySector(sectors, right, bottom).points, 5);
  assert.equal(penaltySector(sectors, sectors[0].left - 2, bottom - 6).points, 7);
  assert.equal(penaltySector(sectors, sectors[0].left - 6, bottom - 6), null);
});

test('the guide sweeps the frame at a constant speed with a 15% slower cycle', () => {
  const quarter = 370 / (0.9 * 0.85);
  for (const [quarters, aim] of [[0, 0], [0.25, 0.25], [0.75, 0.75], [1, 1], [1.25, 0.75],
    [1.75, 0.25], [2, 0], [2.25, -0.25], [3, -1], [3.25, -0.75], [4, 0]]) {
    assert.ok(Math.abs(penaltyAim(quarters * quarter) - aim) < 1e-10);
  }
  const step = arena.aimReach / 4;
  assert.ok(Math.abs(penaltyAimX(arena, 0.25) - penaltyAimX(arena, 0) - step) < 1e-10);
  assert.ok(Math.abs(penaltyAimX(arena, 1) - penaltyAimX(arena, 0.75) - step) < 1e-10);
  assert.ok((penaltyAimX(arena, 1) - arena.camera.x + 2.5) * arena.camera.zoom < VIEW.width / 2);
});

test('the power meter keeps its speed and extreme shots miss the cellar target', () => {
  for (const [elapsed, power] of [[0, 0], [455, 0.5], [910, 1], [1365, 0.5], [1820, 0], [2275, 0.5]]) {
    assert.ok(Math.abs(penaltyPower(elapsed / 0.9) - power) < 1e-10);
  }
  assert.ok(penaltyShot(arena, 0, 0.56).sector);
  assert.equal(penaltyShot(arena, 0, 0).sector, null);
  const west = penaltyShot(arena, -1, 0.56);
  const east = penaltyShot(arena, 1, 0.56);
  assert.ok(west.x < arena.west);
  assert.ok(east.x > arena.east);
  assert.equal(west.sector, null);
  assert.equal(east.sector, null);
  const high = penaltyShot(arena, 0, 1);
  assert.ok(high.y < arena.roof);
  assert.equal(high.sector, null);
  assert.equal(high.overflight, true);
});

test('only a contact with the intact lock can break it and overflights have a longer distant leg', () => {
  assert.equal(penaltyShot(arena, 0.67, 0.44).hitLock, true);
  assert.equal(penaltyShot(arena, 0.67, 0.44, false).hitLock, false);
  assert.equal(penaltyShot(arena, 0.67, 0.7).hitLock, false);
  const match = createPenaltyMatch(arena);
  match.phase = 'flight';
  match.shot = penaltyShot(arena, 0, 1);
  advancePenalty(match, PENALTY_TIME.flight, false);
  assert.equal(match.phase, 'flight');
  const duration = penaltyPhaseDuration(match);
  advancePenalty(match, duration - match.elapsed - 15, false);
  assert.ok(penaltyBallFrame(match).y < arena.roof);
  assert.ok(penaltyBallFrame(match).alpha < 0.2);
  advancePenalty(match, 15, false);
  assert.equal(match.phase, 'returning');
});

test('three shots per side alternate, beginning with the rival, and the ball resets after each shot', () => {
  const match = createPenaltyMatch(arena);
  advancePenalty(match, PENALTY_TIME.intro, false);
  for (let round = 0; round < 3; round += 1) {
    assert.equal(match.phase, 'opponent');
    advancePenalty(match, PENALTY_TIME.opponent, true, () => 0.5);
    advancePenalty(match, PENALTY_TIME.flight, false);
    assert.equal(match.shots.at(-1).side, 'rival');
    advancePenalty(match, PENALTY_TIME.returning, false);
    assert.equal(match.phase, 'aim');
    assert.deepEqual(penaltyBallFrame(match), { ...arena.start, scale: 0.34, alpha: 1 });
    advancePenalty(match, 8, true);
    assert.equal(match.phase, 'power');
    assert.equal(match.aim, 0);
    advancePenalty(match, 455 / 0.9, false);
    advancePenalty(match, 16, true);
    assert.equal(match.shot.power, 0.5);
    advancePenalty(match, PENALTY_TIME.flight, true);
    assert.equal(match.shots.at(-1).side, 'hero');
    advancePenalty(match, PENALTY_TIME.returning, false);
    assert.deepEqual(penaltyBallFrame(match), { ...arena.start, scale: 0.34, alpha: 1 });
  }
  assert.equal(match.phase, 'result');
  assert.equal(match.shots.length, 6);
  for (const side of ['hero', 'rival']) {
    assert.equal(match.score[side], match.shots.filter((shot) => shot.side === side).reduce((sum, shot) => sum + shot.points, 0));
  }
  advancePenalty(match, PENALTY_TIME.result, false);
  assert.equal(match.phase, 'outro');
  assert.equal(advancePenalty(match, PENALTY_TIME.outro, false), true);
});
