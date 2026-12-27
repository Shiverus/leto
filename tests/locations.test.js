import assert from 'node:assert/strict';
import test from 'node:test';
import { activeSolids, barsik, canInteract, canWalkThrough, cellarInterior, cellarLayout, cutNettle, getMovement, HERO_HEIGHT, HERO_WIDTH,
  locations, PLAYER_SPEED, resetCutNettles, stairwellLandings, stairwellLayout, stairwells, VIEW, yard } from '../src/world/locations.js';
import { findNettleTarget } from '../src/world/interaction.js';
import { strikeNettle } from '../src/world/nettle-cutting.js';
import { findCatTarget } from '../src/world/cats.js';
import { findYardObject, yardManholes } from '../src/world/yard-objects.js';

const walkVelocity = ({ axis, sign }) => axis === 'x' ? getMovement(sign, 0) : getMovement(0, sign);

test('diagonal movement has the same speed as axis-aligned movement', () => {
  assert.equal(PLAYER_SPEED, 78 * 1.5);
  assert.deepEqual(getMovement(0, 0), { x: 0, y: 0 });
  assert.deepEqual(getMovement(1, 0), { x: PLAYER_SPEED, y: 0 });
  const diagonal = getMovement(-1, 1);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - PLAYER_SPEED) < 1e-9);
});

test('location spawns and entrance links are valid', () => {
  const byKey = new Map(locations.map((location) => [location.key, location]));
  for (const { key, size, spawn, solids, triggers } of locations) {
    assert.ok(size.width >= VIEW.width && size.height >= VIEW.height, key);
    assert.ok(triggers.every((trigger) => trigger.walk
      ? !canWalkThrough(spawn, trigger, walkVelocity(trigger.walk))
      : !canInteract(spawn, trigger)), `${key}: initial spawn stands outside exit zones`);
    for (const solid of solids) {
      assert.ok(solid.x >= 0 && solid.y >= 0, `${key}: ${solid.id}`);
      assert.ok(solid.x + solid.width <= size.width && solid.y + solid.height <= size.height);
    }
    for (const trigger of triggers) {
      const target = byKey.get(trigger.target);
      assert.ok(target, key);
      assert.ok(target.triggers.some((next) => next.target === key), `${key} → ${target.key} has a return route`);
      const { x, y } = trigger.targetSpawn;
      assert.ok(x >= 5 && x <= target.size.width - 5 && y >= 7 && y <= target.size.height, key);
      for (const solid of target.solids) {
        const blocked = x + 5 > solid.x && x - 5 < solid.x + solid.width
          && y > solid.y && y - 7 < solid.y + solid.height;
        assert.ok(!blocked, `${key} → ${target.key}: spawn inside ${solid.id}`);
      }
    }
  }
});

test('each yard door leads to five floors with a separate palette and unique contents', () => {
  assert.equal(stairwells.length, 15);
  assert.equal(new Set(stairwells.map(({ stairwell }) => JSON.stringify(stairwell.contents))).size, 15);
  for (const { stairwell: { contents } } of stairwells) {
    const details = contents.furniture.length + contents.sill.length + contents.accents.length + 1 + Number(Boolean(contents.mark));
    assert.equal(details, contents.base * 6);
  }
  assert.equal(new Set(stairwells.map(({ stairwell }) => stairwell.paint.wall)).size, 15);
  const placements = stairwells.map(({ stairwell }) => JSON.stringify(stairwell.contents.furniture.map(({ x, y }) => [x, y])));
  assert.equal(new Set(placements).size, 15);
});

test('the stair flights flank the window and each has three standing hero widths', () => {
  const { floor, entrance, floorUp, floorDown, landing, landingUp, landingDown, window } = stairwellLayout;
  for (const flight of [floorUp, floorDown, landingUp, landingDown]) {
    assert.equal(flight.width, 3 * HERO_WIDTH);
  }
  assert.equal(window.x + window.width / 2, (landingDown.x + landingUp.x + landingUp.width) / 2);
  assert.equal(entrance.y, floor.y + floor.height);
  assert.equal(landingDown.y, landing.y + landing.height);
  assert.equal(landingUp.y, landingDown.y);
  assert.ok(landingDown.x + landingDown.width < landingUp.x);
});

test('the south door leads to the first floor and each floor change crosses a furnished landing', () => {
  const entrances = yard.triggers.filter(({ target }) => target.startsWith('stairwell'));
  assert.equal(stairwellLandings.length, 12);
  for (const [index, entry] of entrances.entries()) {
    const floors = stairwells.filter(({ stairwell }) => stairwell.entrance === index + 1);
    const landings = stairwellLandings.filter(({ stairwell }) => stairwell.entrance === index + 1);
    const first = floors[0];
    const [exit, firstUp] = first.triggers;
    assert.equal(entry.target, first.key);
    assert.equal(entry.targetSpawn.x, exit.x);
    assert.ok(entry.targetSpawn.y > stairwellLayout.floor.y && entry.targetSpawn.y < stairwellLayout.entrance.y);
    assert.equal(exit.target, 'yard');
    assert.equal(exit.targetSpawn.x, entry.x);
    assert.equal(exit.doorway, true);
    assert.equal(exit.walk.sign, 1);
    assert.equal(firstUp.walk.sign, -1);
    assert.equal(first.triggers.length, 2);
    assert.equal(floors.at(-1).triggers.length, 1);
    assert.deepEqual(floors.map(({ stairwell }) => stairwell.floor), [1, 2, 3, 4, 5]);
    for (const [i, midway] of landings.entries()) {
      const lower = floors[i];
      const upper = floors[i + 1];
      const [toLower, toUpper] = midway.triggers;
      assert.equal(lower.triggers[1].target, midway.key);
      assert.equal(upper.triggers[0].target, midway.key);
      assert.equal(toLower.target, lower.key);
      assert.equal(toUpper.target, upper.key);
      assert.ok(toLower.x < toUpper.x);
      assert.ok(midway.stairwell.contents.furniture.length > 0);
      for (const trigger of [lower.triggers[1], upper.triggers[0], toLower, toUpper]) {
        assert.ok(canWalkThrough(trigger, trigger, walkVelocity(trigger.walk)));
      }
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

test('entrance flower beds reach the original road, with benches and bins beside each path', () => {
  assert.deepEqual(yard.road, { x: 736, y: 314, width: 1024, height: 932, radius: 88 });
  const house = yard.buildings.find(({ id }) => id === 'north-house');
  const bins = yard.props.filter(({ id }) => id.startsWith('entry-bin-'));
  for (const [index, bin] of bins.entries()) {
    const leftBench = yard.props.find(({ id }) => id === `entrance-${index + 1}-bench-left`);
    const rightBench = yard.props.find(({ id }) => id === `entrance-${index + 1}-bench-right`);
    const entrance = yard.props.find(({ id }) => id === `entrance-${index + 1}`);
    for (const prop of [bin, leftBench, rightBench]) {
      const [width, height] = prop.footprint;
      const bed = yard.entranceBeds.find((area) => prop.x - width / 2 >= area.x && prop.x + width / 2 <= area.x + area.width);
      assert.ok(bed, prop.id);
      assert.equal(bed.y, house.y + house.height);
      assert.ok(bed.height > 42);
      assert.ok(prop.y - height >= bed.y && prop.y <= bed.y + bed.height, prop.id);
    }
    assert.equal(bin.x, leftBench.x);
    assert.ok(bin.y - bin.footprint[1] > leftBench.y);
    assert.ok(!yard.entranceBeds.some((bed) => entrance.x > bed.x && entrance.x < bed.x + bed.width));
  }
  const fences = yard.props.filter(({ id }) => id.startsWith('entry-flowers-'));
  for (const bed of yard.entranceBeds) {
    const border = fences.filter(({ x }) => x > bed.x && x < bed.x + bed.width);
    assert.ok(border.length > 0, bed.id);
    assert.ok(border.every(({ y }) => y === bed.y + bed.height), bed.id);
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

test('the wild garden is densely planted inside the fenced-off southwest area', () => {
  const plants = yard.props.filter(({ id }) => id.startsWith('wild-'));
  assert.equal(plants.filter(({ kind }) => kind === 'tree').length, 39);
  assert.equal(plants.filter(({ kind }) => kind === 'wild-shrub').length, 145);
  assert.ok(new Set(plants.map(({ texture }) => texture)).size >= 10);
  for (const plant of plants) {
    const [width, height] = plant.footprint;
    assert.ok(plant.x - width / 2 >= 0 && plant.x + width / 2 <= 710, plant.id);
    assert.ok(plant.y - height >= 868 && plant.y <= 1320, plant.id);
  }
});

function scanYard() {
  const step = 2;
  const columns = Math.floor((yard.size.width - 10) / step) + 1;
  const rows = Math.floor((yard.size.height - 7) / step) + 1;
  const cells = new Uint8Array(columns * rows).fill(1);
  const indexOf = (x, y) => Math.round((y - 7) / step) * columns + Math.round((x - 5) / step);
  // Rasterize rectangles expanded by the 10 × 7 foot-aligned player body.
  for (const solid of activeSolids(yard)) {
    const left = Math.max(0, Math.floor((solid.x - 10) / step) + 1);
    const right = Math.min(columns - 1, Math.ceil((solid.x + solid.width) / step) - 1);
    const top = Math.max(0, Math.floor((solid.y - 7) / step) + 1);
    const bottom = Math.min(rows - 1, Math.ceil((solid.y + solid.height) / step) - 1);
    for (let y = top; y <= bottom; y += 1) {
      if (left <= right) cells.fill(0, y * columns + left, y * columns + right + 1);
    }
  }
  const start = indexOf(yard.spawn.x, yard.spawn.y);
  assert.equal(cells[start], 1);
  const queue = [start];
  cells[start] = 2;
  for (let i = 0; i < queue.length; i += 1) {
    const index = queue[i];
    const x = index % columns;
    const y = Math.floor(index / columns);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const next = ny * columns + nx;
      if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && cells[next] === 1) {
        cells[next] = 2;
        queue.push(next);
      }
    }
  }
  let free = 0;
  let reachable = 0;
  for (let y = 595; y <= 838; y += step) {
    for (let x = 29; x <= 665; x += step) {
      const cell = cells[indexOf(x, y)];
      if (cell) free += 1;
      if (cell === 2) reachable += 1;
    }
  }
  return { free, reachable, canReach: (x, y) => cells[indexOf(x, y)] === 2 };
}

test('the ring remains connected and the thicket behind garages opens only through reachable nettle cuts', () => {
  resetCutNettles();
  try {
    let state = scanYard();
    for (const [x, y] of [[1300, 358], [1715, 700], [1300, 1189], [785, 700], [100, 350]]) {
      assert.ok(state.canReach(x, y), `${x}, ${y}`);
    }
    for (const [x, y] of [[400, 1000], [1250, 1310], [200, 60]]) {
      assert.ok(!state.canReach(x, y), `${x}, ${y}`);
    }
    assert.equal(state.reachable, 0, 'the secret grove is inaccessible before cutting');
    const cuts = [];
    const secret = yard.props.filter(({ id }) => id.startsWith('secret-nettle'));
    while (cuts.length < secret.length) {
      let target;
      // A cut must have a genuinely reachable player stance and an unobstructed facing ray.
      for (let y = 599; y <= 821 && !target; y += 2) {
        for (let x = 595; x <= 791 && !target; x += 2) {
          if (!state.canReach(x, y)) continue;
          for (const direction of ['left', 'right', 'up', 'down']) {
            const candidate = findNettleTarget(yard, { x, y }, direction, true);
            if (candidate?.id.startsWith('secret-nettle')) {
              target = candidate;
              break;
            }
          }
        }
      }
      if (!target) break;
      cuts.push(target.id);
      cutNettle(target.id);
      state = scanYard();
      if (cuts.length === 1) assert.ok(!state.canReach(54, 690), 'one cut does not open the whole grove');
    }
    assert.equal(cuts.length, secret.length, `accessible nettles: ${cuts.join(', ')}`);
    for (const [x, y] of [[54, 690], [270, 700], [480, 690]]) assert.ok(state.canReach(x, y), `clearing ${x}, ${y}`);
    assert.ok(state.free <= 32227 * 0.25, `free area after all cuts: ${state.free} samples`);
    assert.ok(state.reachable >= state.free * 0.95, 'cleared area remains walkable');
  } finally {
    resetCutNettles();
  }
});

test('the five cats in the yard have a reachable petting stance, including the cat in the unlocked grove', () => {
  const cats = yard.props.filter(({ kind }) => kind === 'cat');
  assert.equal(cats.length, 5);
  assert.equal(new Set(cats.map(({ coat }) => coat)).size, 5);
  assert.equal(new Set(cats.map(({ pose }) => pose)).size, 5);
  resetCutNettles();
  try {
    let state = scanYard();
    for (const cat of cats) {
      const position = { x: cat.x, y: cat.y + 9 };
      assert.equal(state.canReach(position.x, position.y), cat.id !== 'cat-ginger', cat.id);
      assert.equal(findCatTarget(yard, position)?.prop.id, cat.id);
    }
    for (const prop of yard.props.filter(({ id }) => id.startsWith('secret-nettle'))) cutNettle(prop.id);
    state = scanYard();
    for (const cat of cats) assert.ok(state.canReach(cat.x, cat.y + 9), cat.id);
  } finally {
    resetCutNettles();
  }
});

test('Barsik has a clear rescue stance inside the cellar and no duplicate in the yard', () => {
  const cats = locations.flatMap(({ props = [] }) => props.filter(({ kind }) => kind === 'cat'));
  assert.equal(cats.length, 6);
  assert.deepEqual(cats.filter(({ id }) => id === barsik.id), [barsik]);
  assert.ok(cellarInterior.props.includes(barsik));
  assert.equal(findCatTarget(cellarInterior, { x: barsik.x, y: barsik.y + 14 })?.label, 'E · Забрать Барсика');
});

test('the cellar fits nine evenly spaced doors at the standing hero scale', () => {
  assert.equal(cellarLayout.doors.length, 9);
  assert.equal(cellarLayout.length, 471);
  for (const [i, x] of cellarLayout.doors.entries()) {
    assert.equal(x, cellarLayout.x + 14 + i * 47);
    assert.ok(x + cellarLayout.doorWidth < cellarLayout.x + cellarLayout.length);
  }
  assert.equal(cellarLayout.width, 4 * HERO_WIDTH);
  assert.equal(cellarLayout.doorHeight, 2 * HERO_HEIGHT);
  assert.equal(cellarLayout.stairs.width, 3 * HERO_WIDTH);
  assert.equal(cellarLayout.stairs.x + cellarLayout.stairs.length, cellarLayout.x);
  assert.ok(cellarInterior.size.width >= cellarLayout.x + cellarLayout.length);
  assert.ok(barsik.x >= cellarLayout.x + cellarLayout.length - 2 * HERO_WIDTH);
});

test('the cellar exit starts at the western end of the steps and requires movement towards it', () => {
  const [exit] = cellarInterior.triggers;
  const left = getMovement(-1, 0);
  assert.equal(exit.doorway, true);
  assert.ok(canWalkThrough(exit, exit, left));
  assert.ok(!canWalkThrough(exit, exit, getMovement(1, 0)));
  assert.ok(!canWalkThrough(exit, exit, getMovement(0, 0)));
  assert.ok(!canWalkThrough(cellarInterior.spawn, exit, left));
});

test('every yard object can be reached from the entrance before cutting nettles', () => {
  const state = scanYard();
  const looted = new Set();
  const targets = [
    ...yard.props.filter(({ kind }) => ['loft', 'bin', 'bench-left', 'bench-right', 'football-boy'].includes(kind)),
    ...yardManholes(yard),
  ];
  for (const { id, x, y } of targets) {
    let found = false;
    for (let py = y - 32; py <= y + 34 && !found; py += 2) {
      for (let px = x - 42; px <= x + 42 && !found; px += 2) {
        found = state.canReach(px, py) && findYardObject(yard, { x: px, y: py }, looted)?.prop.id === id;
      }
    }
    assert.ok(found, `${id} has a reachable interaction spot`);
  }
});

test('the power shed cache stays closed until its doorway nettle is fully cut', () => {
  const door = { x: 1566, y: 937 };
  const approach = { x: 1592, y: 933 };
  const shed = yard.props.find(({ id }) => id === 'power-shed');
  const guard = shed.cacheGuard;
  const looted = new Set();
  resetCutNettles();
  try {
    const covered = scanYard();
    assert.ok(covered.canReach(approach.x, approach.y));
    assert.equal(findNettleTarget(yard, approach, 'left', true)?.id, guard);
    assert.ok(!covered.canReach(door.x, door.y));
    assert.equal(findYardObject(yard, door, looted), undefined);

    strikeNettle(guard, () => 0);
    assert.equal(findYardObject(yard, door, looted), undefined);
    for (const { id } of yard.props.filter(({ id }) => id.startsWith('power-nettle-') && id !== guard)) {
      cutNettle(id);
    }
    const aroundDoor = scanYard();
    for (const position of [{ x: 1547, y: 936 }, { x: 1585, y: 936 }, { x: 1566, y: 950 }]) {
      assert.ok(aroundDoor.canReach(position.x, position.y));
      assert.equal(findYardObject(yard, position, looted), undefined);
    }
    cutNettle(guard);
    assert.ok(scanYard().canReach(door.x, door.y));
    assert.equal(findYardObject(yard, door, looted)?.prop.id, shed.id);
  } finally {
    resetCutNettles();
  }
});
