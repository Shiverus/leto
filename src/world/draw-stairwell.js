import { stairFlightX, stairwellLayout } from './locations.js';
import { grain, onLine, path, randomFrom, rect, shape, stroke } from './interior-pixels.js';

const digits = [
  [[3, 6], [10, 1], [9, 22]],
  [[1, 5], [5, 1], [12, 2], [14, 6], [11, 11], [3, 17], [2, 22], [15, 21]],
  [[2, 2], [12, 1], [14, 5], [11, 10], [6, 11], [12, 12], [15, 17], [11, 22], [2, 21]],
  [[10, 2], [2, 15], [16, 15], [12, 15], [12, 4], [12, 23]],
  [[14, 1], [3, 2], [2, 11], [8, 9], [13, 12], [14, 17], [9, 22], [2, 21]],
];
const wallMarks = {
  sun: [[[1, 9], [4, 5], [9, 5], [12, 10], [9, 14], [4, 14], [1, 9]], [[6, 1], [7, 3]],
    [[16, 6], [13, 7]], [[2, 3], [0, 1]], [[7, 16], [8, 18]], [[15, 13], [17, 14]]],
  kite: [[[8, 0], [14, 8], [8, 14], [2, 7], [8, 0], [8, 14], [12, 18], [10, 21], [14, 24]]],
  lines: [[[0, 2], [5, 1], [2, 8], [7, 8], [11, 3], [13, 8], [16, 7]], [[1, 11], [9, 10], [15, 11]]],
};

function windowAndRadiator(ctx, floor, contents) {
  const { x, y, width, height } = stairwellLayout.window;
  const right = x + width;
  const sill = y + height;
  rect(ctx, '#756e61', x - 3, y - 3, width + 6, height + 5);
  rect(ctx, '#fff0c9', x, y, width, height);
  rect(ctx, '#ecd49a', x + 3, y + 3, width - 6, height - 5);
  for (let column = x + 3; column < right - 3; column += 3) {
    const canopy = Math.round(sill - 12 + floor + Math.sin(column * 0.45 + floor) * 3);
    rect(ctx, '#a5a570', column, canopy, 3, sill - canopy);
  }
  rect(ctx, '#c4b79d', x + width / 2 - 1, y + 1, 3, height - 2);
  rect(ctx, '#fff4d7', x + width / 2 - 1, y + 1, 1, height - 2);
  rect(ctx, '#f6e8c6', x + 1, y + 13, width - 2, 2);
  stroke(ctx, '#fff3d3', 1, [[right - 12, y + 1], [right - 1, y - 1], [right - 1, sill - 1], [right - 12, sill - 2], [right - 12, y + 1]]);
  if (contents.window === 'curtains') {
    for (const [edge, direction] of [[x, 1], [right, -1]]) {
      shape(ctx, contents.fabric, [[edge, y + 2], [edge + 9 * direction, y + 2], [edge + 5 * direction, y + 18],
        [edge + 10 * direction, sill - 2], [edge, sill - 3]]);
      stroke(ctx, '#75665383', 1, [[edge + 4 * direction, y + 4], [edge + 2 * direction, y + 18], [edge + 5 * direction, sill - 4]]);
      rect(ctx, '#987e5d', edge + (direction < 0 ? -7 : 0), y + 18, 7, 1);
    }
    rect(ctx, '#917d60', x - 1, y, width + 2, 1);
  } else if (contents.window === 'cracked') {
    stroke(ctx, '#786f60', 1, [[right - 2, sill - 3], [right - 14, y + 19], [right - 9, y + 14], [right - 16, y + 3]]);
    stroke(ctx, '#a28b6e', 1, [[right - 14, y + 19], [right - 23, y + 22], [right - 26, y + 16]]);
  } else if (contents.window === 'dusty') {
    for (const [dx, dy] of [[3, 7], [18, 25], [29, 7], [36, 24]]) {
      shape(ctx, '#6e635a48', [[x + dx, y + dy], [x + dx + 4, y + dy - 2], [x + dx + 6, y + dy + 4], [x + dx + 1, y + dy + 7]]);
    }
  } else {
    for (const [dx, dy] of [[0, 4], [3, 12], [21, 19], [38, 24]]) rect(ctx, '#8a735b', x + dx, y + dy, 3, 2);
  }
  rect(ctx, '#f2dfb8', x - 4, sill, width + 8, 2);
  rect(ctx, '#968670', x - 4, sill + 2, width + 8, 2);
  stroke(ctx, '#424b41', 2, [[x + 2, sill + 13], [x + 2, sill + 8], [right - 2, sill + 8], [right - 2, sill + 13]]);
  rect(ctx, '#514c43', x + 8, sill + 6, width - 16, 7);
  for (let rib = x + 9; rib < right - 8; rib += 4) {
    rect(ctx, '#95907e', rib, sill + 5, 2, 7);
  }
}

function mailboxes(ctx, x, y) {
  rect(ctx, '#354c46', x - 2, y - 2, 37, 20);
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const boxX = x + column * 9;
      const boxY = y + row * 9;
      rect(ctx, '#78847a', boxX, boxY, 7, 7);
      rect(ctx, '#30382e', boxX + 1, boxY + 1, 5, 1);
      rect(ctx, '#adab8b', boxX + 2, boxY + 3, 2, 2);
      rect(ctx, '#4b483d', boxX + 5, boxY + 5, 1, 1);
    }
  }
}

function tiles(ctx, x, y, width, height, random) {
  const colors = ['#908773', '#686d63', '#a0987f', '#77877e'];
  rect(ctx, '#68645a', x, y, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  for (let row = 0; row * 6 <= height + 6; row += 1) {
    const cy = y + row * 6;
    for (let cx = x - 7 + row % 2 * 8; cx < x + width + 8; cx += 16) {
      const color = colors[Math.floor(random() * colors.length)];
      shape(ctx, color, [[cx, cy - 5], [cx + 8, cy], [cx, cy + 5], [cx - 8, cy]]);
      rect(ctx, '#d1bd8556', cx - 2, cy - 1, 3, 1);
      if (random() < 0.42) rect(ctx, '#484c405c', cx + 1, cy + 2, 4, 1);
    }
  }
  ctx.restore();
}

function flight(ctx, flight, paint, ascending, closed) {
  const { landing } = stairwellLayout;
  const { top, width } = flight;
  const bottom = landing.y;
  const at = (y, across = 0) => [stairFlightX(flight, y) + across, y];
  const strip = (color, from, to, left = 0, right = width) =>
    shape(ctx, color, [at(from, left), at(from, right), at(to, right), at(to, left)]);
  const highTreads = ['#ab9d86', '#a69a85', '#a09580', '#9b8d77', '#9c8e78', '#928674', '#928673', '#8c806d'];
  const lowTreads = ['#424c4c', '#484f4c', '#515750', '#5a6057', '#62695f', '#73776a', '#818173', '#8e8674'];
  const nearSide = ascending ? -1 : width;
  const edge = ascending ? -7 : width + 7;
  strip('#343533', top - 1, bottom + 3, Math.min(edge, nearSide), Math.max(edge, nearSide));
  if (closed) {
    strip(paint.shade, top, bottom);
    strip(paint.wall, top, top + 23);
    strip(paint.lit, top + 22, top + 24, 1, width - 1);
    strip('#574b3c', bottom - 7, bottom - 3, -2, width + 2);
  } else {
    const treadTop = ascending ? top : top + 5;
    strip('#272c2d', top - 3, bottom);
    for (let i = 0; i < 8; i += 1) {
      const y = treadTop + Math.round((bottom - treadTop) * i / 8);
      const next = treadTop + Math.round((bottom - treadTop) * (i + 1) / 8);
      const tread = (ascending ? highTreads : lowTreads)[i];
      strip(tread, y, next);
      if (ascending) {
        strip('#c8b293', next - 4, next - 3);
        strip('#544a41', next - 3, next);
      } else {
        strip('#303a3c', y, y + 2);
        strip('#b0a38b57', y + 2, y + 3);
      }
      const [x] = at(next - 4, 3 + i * 7 % 21);
      rect(ctx, '#4c453850', x, next - 4, 4, 1);
    }
    if (!ascending) {
      strip('#a0937c', top - 3, top - 1);
      strip('#242a2d', top - 1, treadTop + 3);
      strip('#393a345b', treadTop + 3, treadTop + 12);
      strip('#b2a18a', bottom - 1, bottom + 1);
    }
  }
  for (const side of [-2, width + 2]) {
    const rail = (y) => [stairFlightX(flight, y) + side + (side < 0 ? -2 : 2), y - 8];
    stroke(ctx, paint.shade, 4, [at(top, side), at(bottom + 1, side)]);
    for (const y of [top + 1, top + 16, top + 32, bottom - 1].filter((y) => y <= bottom)) {
      stroke(ctx, paint.rail, 2, [rail(y), at(y + 1, side)]);
    }
    stroke(ctx, '#594635', 3, [rail(top), rail(bottom)]);
    stroke(ctx, '#bb9668', 1, [rail(top), rail(bottom)]);
  }
}

function exitDoor(ctx, flight) {
  const y = flight.top + 5;
  const x = flight.topX + 5;
  const width = flight.width - 10;
  rect(ctx, '#3c342c', x - 2, y - 36, width + 4, 37);
  rect(ctx, '#9c8566', x, y - 34, width, 3);
  rect(ctx, '#d0a96f', x + 2, y - 31, width - 4, 31);
  shape(ctx, '#f0ce90', [[x + 8, y - 29], [x + width - 3, y - 28], [x + width - 3, y], [x + 5, y]]);
  shape(ctx, '#665441', [[x + 1, y - 30], [x + 7, y - 26], [x + 7, y + 1], [x + 1, y - 3]]);
  rect(ctx, '#a28359', x + 6, y - 15, 2, 2);
  rect(ctx, '#72634f', x, y, width, 2);
}

function sconce(ctx, x, y) {
  const glow = ctx.createRadialGradient(x, y + 1, 1, x, y + 1, 13);
  glow.addColorStop(0, '#ffd992a7');
  glow.addColorStop(1, '#ffd99200');
  rect(ctx, glow, x - 14, y - 12, 28, 26);
  rect(ctx, '#75614b', x - 4, y - 1, 8, 2);
  rect(ctx, '#fae1a7', x - 2, y + 1, 4, 2);
}

function room(ctx, stairwell, random) {
  const { paint, floor, topFloor, contents } = stairwell;
  const { landing, upFlight, downFlight } = stairwellLayout;
  const right = landing.x + landing.width;
  rect(ctx, '#28262e', 0, 0, 384, 216);
  shape(ctx, '#1e2228', [[145, 20], [239, 20], [259, 42], [259, 114], [right + 4, 122],
    [right + 4, 204], [landing.x - 4, 204], [landing.x - 4, 122], [125, 114], [125, 42]]);
  rect(ctx, paint.plaster, 145, 22, 94, 63);
  rect(ctx, '#837a6a', 145, 20, 94, 3);
  rect(ctx, paint.lit, 145, 55, 94, 31);
  rect(ctx, paint.wall, 145, 82, 94, 4);
  shape(ctx, '#a99a86', [[145, 22], [128, 41], [128, 119], [145, 85]]);
  shape(ctx, '#b2a18b', [[239, 22], [256, 41], [256, 119], [239, 85]]);
  shape(ctx, paint.shade, [[145, 55], [128, 64], [128, 119], [145, 85]]);
  shape(ctx, paint.wall, [[239, 55], [256, 64], [256, 119], [239, 85]]);
  stroke(ctx, paint.rail, 1, [[129, 64], [145, 55], [239, 55], [255, 64]]);
  stroke(ctx, '#cebda4', 1, [[148, 25], [235, 25], [251, 43], [251, 69]]);
  windowAndRadiator(ctx, floor, contents);
  tiles(ctx, 145, 85, 94, upFlight.top - 83, random);

  const wings = [
    { x: landing.x, width: upFlight.x - landing.x, top: 118 },
    { x: downFlight.x + downFlight.width, width: right - downFlight.x - downFlight.width, top: 118 },
  ];
  for (const { x, width, top } of wings) {
    rect(ctx, paint.plaster, x, top, width, landing.y - top);
    rect(ctx, paint.lit, x, top + 16, width, landing.y - top - 16);
    rect(ctx, paint.shade, x, landing.y - 3, width, 3);
    rect(ctx, '#5d584b', x, top - 1, width, 1);
    for (let i = 0; i < 34; i += 1) {
      const px = x + 3 + Math.floor(random() * (width - 6));
      const py = top + 2 + Math.floor(random() * (landing.y - top - 4));
      rect(ctx, i % 3 ? '#53473633' : '#fff4cb4a', px, py, 1 + i % 3, 1);
    }
  }
  sconce(ctx, 103, 124);
  sconce(ctx, 278, 124);
  if (floor === 1) mailboxes(ctx, 111, 128);
  if (contents.mark) {
    ctx.save();
    ctx.translate(252, 130);
    ctx.scale(0.64, 0.64);
    for (const line of wallMarks[contents.mark]) stroke(ctx, '#443d395e', 1.3, line);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(floor === 1 ? 95 : 133, 129);
  ctx.scale(0.56, 0.56);
  ctx.rotate((floor % 2 ? -1 : 1) * 0.08);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stroke(ctx, paint.ink, 4, digits[floor - 1]);
  ctx.restore();

  tiles(ctx, landing.x, landing.y, landing.width, landing.bottom - landing.y, random);
  const shade = ctx.createLinearGradient(0, landing.y, 0, landing.bottom);
  shade.addColorStop(0, '#46443465');
  shade.addColorStop(0.37, '#33303a00');
  shade.addColorStop(1, '#332b3368');
  rect(ctx, shade, landing.x, landing.y, landing.width, landing.bottom - landing.y);
  flight(ctx, upFlight, paint, true, topFloor);
  flight(ctx, downFlight, paint, false, false);
  if (floor === 1) exitDoor(ctx, downFlight);
  for (const accent of contents.accents) drawAccent(ctx, accent);
  rect(ctx, '#3d3f38', landing.x, landing.bottom, landing.width, 3);
  rect(ctx, '#70604d', landing.x, landing.bottom, landing.width, 1);
}

function drawAccent(ctx, { kind, x, y }) {
  switch (kind) {
    case 'tag':
      rect(ctx, '#d3c2a4b0', x - 4, y - 4, 8, 6);
      rect(ctx, '#75645585', x - 2, y - 2, 4, 1);
      break;
    case 'hook':
      stroke(ctx, '#474741a9', 1, [[x, y - 3], [x, y + 1], [x + 2, y + 2]]);
      rect(ctx, '#b0a28c', x - 1, y - 3, 2, 1);
      break;
    case 'tape':
      shape(ctx, '#dbbd828d', [[x - 4, y - 1], [x + 2, y - 3], [x + 3, y], [x - 3, y + 2]]);
      break;
    case 'dab':
    case 'leaf':
      rect(ctx, kind === 'dab' ? '#594c4176' : '#746e36a8', x, y, 3, 1);
      break;
    case 'peel':
      shape(ctx, '#c3ad928c', [[x - 5, y - 2], [x + 2, y - 4], [x + 4, y - 1], [x, y + 3], [x - 4, y + 2]]);
      break;
    case 'scuff':
      stroke(ctx, '#514e4770', 1, [[x - 4, y - 3], [x - 1, y - 1], [x + 4, y + 1]]);
      break;
    case 'tile-chip':
      rect(ctx, '#b5a98c75', x - 3, y, 5, 1);
      rect(ctx, '#55535179', x - 3, y + 1, 3, 1);
      break;
    case 'doily':
      rect(ctx, '#8d765883', x - 5, y - 3, 10, 6);
      stroke(ctx, '#bab08c83', 1, [[x - 3, y - 2], [x + 3, y - 2], [x + 3, y + 1], [x - 3, y + 1]]);
      break;
    case 'paper':
      shape(ctx, '#c8baa195', [[x - 4, y - 1], [x + 2, y - 3], [x + 5, y], [x - 2, y + 2]]);
      break;
    case 'lid':
      rect(ctx, '#7c7976', x - 2, y - 2, 5, 4);
      rect(ctx, '#ae9f86', x - 1, y - 2, 3, 1);
      break;
    case 'rubbish':
      rect(ctx, '#665845b6', x - 5, y - 1, 10, 4);
      rect(ctx, '#b89a73a4', x - 2, y - 2, 4, 2);
      rect(ctx, '#88765b', x + 3, y + 1, 3, 1);
      break;
    case 'stain':
      shape(ctx, '#433d3264', [[x - 6, y], [x - 1, y - 3], [x + 5, y - 2], [x + 7, y + 1], [x + 2, y + 3]]);
      break;
  }
}

function plant(ctx, kind) {
  const tall = kind === 'ficus';
  const height = tall ? 29 : 16;
  const petals = kind === 'geranium' ? '#bf7658' : '#a392b6';
  shape(ctx, '#604a3d', [[-7, -9], [7, -9], [5, 0], [-5, 0]]);
  rect(ctx, '#b08366', -8, -10, 16, 3);
  rect(ctx, '#d29b74', -7, -9, 2, 7);
  if (kind === 'aloe') {
    shape(ctx, '#697c4a', [[-2, -9], [-10, -21], [-3, -17], [-1, -24], [3, -14], [10, -20], [4, -9]]);
    stroke(ctx, '#a5a270', 1, [[-1, -11], [-2, -17]]);
    return;
  }
  for (const [x, y] of [[-8, -height + 2], [-3, -height], [5, -height + 1],
    [8, -height + 7], [-6, -height + 7], [2, -height + 4]]) {
    stroke(ctx, '#5b6240', 1, [[0, -9], [x, y]]);
    rect(ctx, tall ? '#4b6a4c' : '#6e8550', x - 3, y, 7, tall ? 4 : 3);
    rect(ctx, tall ? '#81905e' : petals, x - 2, y - 1, tall ? 3 : 5, 2);
    if (!tall) rect(ctx, '#e5ba7a', x, y, 1, 1);
  }
}

function furniture(ctx, kind) {
  const bench = kind === 'bench';
  const chair = kind === 'chair';
  const width = bench ? 36 : 16;
  const x = -width / 2;
  if (bench || chair) {
    rect(ctx, '#57473a', x + 1, chair ? -25 : -19, 2, 17);
    rect(ctx, '#57473a', x + width - 3, chair ? -25 : -19, 2, 17);
    rect(ctx, chair ? '#716f71' : '#695442', x, chair ? -26 : -20, width, 7);
    rect(ctx, '#918275', x + 1, chair ? -26 : -20, width - 2, 1);
  }
  rect(ctx, '#544337', x + 2, -9, 2, 9);
  rect(ctx, '#544337', x + width - 4, -9, 2, 9);
  shape(ctx, chair ? '#939599' : '#9b7858', [[x + 2, -13], [x + width - 2, -13], [x + width, -9], [x, -9]]);
  rect(ctx, '#715541', x, -9, width, 3);
  stroke(ctx, '#c6a783', 1, [[x + 1, -10], [x + width - 1, -10]]);
}

function bicycle(ctx) {
  for (const x of [-12, 12]) {
    stroke(ctx, '#363934', 2, [[x - 5, -13], [x + 5, -13], [x + 7, -8], [x + 5, -3],
      [x - 5, -3], [x - 7, -8], [x - 5, -13]]);
    stroke(ctx, '#a7a69c', 1, [[x - 4, -12], [x + 4, -12], [x + 6, -8], [x + 4, -4],
      [x - 4, -4], [x - 6, -8], [x - 4, -12]]);
  }
  stroke(ctx, '#8c5145', 2, [[-12, -8], [-6, -17], [0, -8], [-12, -8], [0, -8], [8, -17], [-6, -17]]);
  stroke(ctx, '#ada89d', 2, [[12, -8], [8, -21], [12, -22]]);
  rect(ctx, '#464039', -10, -19, 7, 2);
}

function object(ctx, kind) {
  if (['ficus', 'geranium', 'violet', 'aloe'].includes(kind)) {
    plant(ctx, kind);
    return;
  }
  if (['bench', 'chair', 'stool'].includes(kind)) {
    furniture(ctx, kind);
    return;
  }
  if (kind === 'bicycle') {
    bicycle(ctx);
    return;
  }
  switch (kind) {
    case 'crate':
      shape(ctx, '#64503d', [[-12, -13], [9, -13], [12, -9], [12, 0], [-11, 0]]);
      rect(ctx, '#ac865f', -11, -10, 22, 3);
      rect(ctx, '#977152', -11, -5, 22, 3);
      rect(ctx, '#6e5241', -7, -9, 2, 9);
      rect(ctx, '#6e5241', 6, -9, 2, 9);
      break;
    case 'jars':
    case 'bottle': {
      const single = kind === 'bottle';
      for (const x of single ? [1] : [-6, 4]) {
        const top = single ? -15 : -10 - (x < 0 ? 2 : 0);
        shape(ctx, '#6e8073', [[x - 2, top], [x + 2, top], [x + 4, top + 6], [x + 4, 0], [x - 4, 0], [x - 4, top + 6]]);
        rect(ctx, '#bbc0a7', x - 3, top + 6, 1, -top - 7);
        rect(ctx, single ? '#ccc5a9' : '#a8735b', x - 3, top, 6, 2);
      }
      break;
    }
    case 'paper':
      shape(ctx, '#807360', [[-9, -5], [5, -7], [9, -4], [8, 0], [-9, 0]]);
      shape(ctx, '#c5baa0', [[-9, -5], [5, -7], [9, -4], [-6, -2]]);
      stroke(ctx, '#8b8173', 1, [[-6, -4], [5, -5]]);
      break;
    case 'tin':
      rect(ctx, '#888c85', -5, -8, 10, 8);
      rect(ctx, '#343a34', -4, -8, 8, 2);
      rect(ctx, '#c2b59a', -4, -6, 2, 5);
      stroke(ctx, '#b79c79', 1, [[-2, -7], [1, -11]]);
      break;
    case 'umbrella':
    case 'broom': {
      const broom = kind === 'broom';
      stroke(ctx, '#ac8762', 2, [[2, -3], [-5, -31], [-2, -33]]);
      shape(ctx, broom ? '#ac8f64' : '#626d70', [[0, -15], [5, -7], [9, 0], [-2, 0], [-1, -11]]);
      stroke(ctx, broom ? '#6c5942' : '#a09583', 1, [[1, -11], [5, 0]]);
      break;
    }
    case 'rug':
      rect(ctx, '#645043', -9, -13, 16, 13);
      rect(ctx, '#9f6c54', -7, -13, 13, 12);
      for (let x = -5; x < 7; x += 4) rect(ctx, '#ba8d73', x, -12, 1, 10);
      rect(ctx, '#d0a989', -9, -13, 4, 3);
      break;
    case 'rubber-boots':
      for (const x of [-7, 2]) {
        shape(ctx, '#424b42', [[x, -13], [x + 5, -13], [x + 5, -5], [x + 9, -3], [x + 9, 0], [x, 0]]);
        rect(ctx, '#78806a', x, -13, 5, 1);
      }
      break;
    case 'watering-can':
      stroke(ctx, '#716f58', 2, [[5, -8], [10, -11], [13, -7], [9, -3]]);
      shape(ctx, '#999579', [[-7, -8], [7, -9], [9, -2], [6, 0], [-7, 0]]);
      stroke(ctx, '#999579', 2, [[-6, -4], [-10, -5], [-15, -10], [-19, -10]]);
      rect(ctx, '#c0af8a', -6, -8, 12, 2);
      break;
  }
}

function sunlight(scene, layer, random, width, height, key) {
  const { window, landing } = stairwellLayout;
  const startY = window.y + window.height - 12;
  const endY = landing.bottom - 8;
  const beamStart = [[window.x + 2, startY], [window.x + window.width - 2, startY]];
  const beamEnd = [[162, endY], [256, endY]];
  const beam = layer('light', width, height, (ctx) => {
    const gradient = ctx.createLinearGradient(189, startY, 236, endY);
    gradient.addColorStop(0, '#ffd89605');
    gradient.addColorStop(0.47, '#ffcd8d31');
    gradient.addColorStop(1, '#ffbc6003');
    shape(ctx, gradient, [beamStart[0], beamStart[1], beamEnd[1], beamEnd[0]]);
    shape(ctx, '#ffe2a32a', [[176, startY], [190, startY], [210, endY - 8], [172, endY]]);
    shape(ctx, '#ffdc9c1c', [[194, startY], [209, startY], [249, endY - 3], [221, endY - 8]]);
    ctx.save();
    path(ctx, [beamStart[0], beamStart[1], beamEnd[1], beamEnd[0]]);
    ctx.clip();
    for (let i = 0; i < 760; i += 1) {
      const x = 161 + Math.floor(random() * 96);
      const y = startY + Math.floor(random() * (endY - startY));
      rect(ctx, i % 3 ? '#ffdda027' : '#694e3522', x, y, 1, 1);
    }
    ctx.restore();
  }).setOrigin(0).setDepth(height + 1);
  const dust = scene.add.graphics().setDepth(height + 2);
  const motes = Array.from({ length: 23 }, () => ({ lateral: random(), height: random(), phase: random() * 6.28,
    speed: 0.022 + random() * 0.034, size: random() < 0.22 ? 2 : 1 }));
  let elapsed = 0;
  const phase = key * 0.47;

  function advance(delta) {
    elapsed += delta / 1000;
    beam.setAlpha(0.77 + 0.13 * Math.sin(elapsed * 1.51 + phase) + 0.08 * Math.cos(elapsed * 0.76));
    dust.clear();
    for (const mote of motes) {
      const progress = (mote.height + elapsed * mote.speed) % 1;
      const [left, y] = onLine(beamStart[0], beamEnd[0], progress);
      const [right] = onLine(beamStart[1], beamEnd[1], progress);
      const x = left + (right - left) * mote.lateral + Math.sin(elapsed * 0.9 + mote.phase) * 3;
      const glow = Math.sin(progress * Math.PI) * (0.34 + 0.32 * (1 + Math.sin(elapsed * 2.4 + mote.phase)) / 2);
      dust.fillStyle(0xffe8b4, glow).fillRect(Math.round(x), Math.round(y), mote.size, 1);
    }
  }

  advance(0);
  return { advance, snapshot: () => beam.alpha };
}

export function drawStairwell(scene, location) {
  const { size, stairwell } = location;
  const { contents, floor, entrance } = stairwell;
  const { window } = stairwellLayout;
  const random = randomFrom(entrance * 2002 + floor);
  const textures = [];
  function layer(name, width, height, draw) {
    const key = `${location.key}-${name}`;
    textures.push(key);
    const texture = scene.textures.createCanvas(key, width, height);
    const ctx = texture.getContext();
    draw(ctx);
    texture.refresh();
    return scene.add.image(0, 0, key);
  }
  scene.events.once('shutdown', () => {
    for (const key of textures) scene.textures.remove(key);
  });
  layer('walls', size.width, size.height, (ctx) => {
    room(ctx, stairwell, random);
    for (const [index, kind] of contents.sill.entries()) {
      ctx.save();
      ctx.translate(index === 0 ? window.x + 6 : window.x + window.width - 6, window.y + window.height);
      ctx.scale(0.64, 0.64);
      object(ctx, kind);
      ctx.restore();
    }
    grain(ctx, size.width, size.height, random);
  }).setOrigin(0);
  for (const [index, { kind, x, y }] of contents.furniture.entries()) {
    layer(`furniture-${index}`, 44, 36, (ctx) => {
      ctx.beginPath();
      ctx.ellipse(22, 33, 13, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#31281e49';
      ctx.fill();
      ctx.translate(22, 33);
      object(ctx, kind);
      grain(ctx, 44, 36, random);
    }).setOrigin(0.5, 33 / 36).setPosition(x, y).setDepth(y);
  }
  const stairwellLight = sunlight(scene, layer, random, size.width, size.height, entrance * 5 + floor);
  return { stairwellLight };
}
