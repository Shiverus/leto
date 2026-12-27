import assert from 'node:assert/strict';
import test from 'node:test';
import { VIEW, yard } from '../src/world/locations.js';
import { advancePenalty, createPenaltyMatch, penaltyArena, penaltyBallFrame, penaltyPower, penaltySector,
  penaltyShot, PENALTY_TIME } from '../src/world/penalty.js';

const arena = penaltyArena(yard.props.find(({ id }) => id === 'cellar'), VIEW.width);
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
  assert.equal(penaltySector(sectors, (sectors[0].left + right) / 2, arena.top - 6, 2).points, 7);
});

test('the power meter cycles and extreme shots miss the cellar target', () => {
  for (const [elapsed, power] of [[0, 0], [455, 0.5], [910, 1], [1365, 0.5], [1820, 0], [2275, 0.5]]) {
    assert.equal(penaltyPower(elapsed), power);
  }
  assert.ok(penaltyShot(arena, 0, 0.56).sector);
  assert.equal(penaltyShot(arena, 0, 0).sector, null);
  const west = penaltyShot(arena, -1, 0.56);
  const east = penaltyShot(arena, 1, 0.56);
  assert.ok(west.x < arena.camera.x - 171 / 2);
  assert.ok(east.x > arena.camera.x + 171 / 2);
  assert.equal(west.sector, null);
  assert.equal(east.sector, null);
  const high = penaltyShot(arena, 0, 1);
  assert.ok(high.y < arena.roof);
  assert.equal(high.sector, null);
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
    assert.deepEqual(penaltyBallFrame(match), { ...arena.start, scale: 1 });
    advancePenalty(match, 8, true);
    assert.equal(match.phase, 'power');
    assert.equal(match.aim, 0);
    advancePenalty(match, 455, false);
    advancePenalty(match, 16, true);
    assert.equal(match.shot.power, 0.5);
    advancePenalty(match, PENALTY_TIME.flight, true);
    assert.equal(match.shots.at(-1).side, 'hero');
    advancePenalty(match, PENALTY_TIME.returning, false);
    assert.deepEqual(penaltyBallFrame(match), { ...arena.start, scale: 1 });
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
