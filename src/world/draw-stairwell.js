import { stairwellLayout } from './locations.js';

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

const rect = (ctx, color, x, y, width, height) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
};

function path(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
}

function shape(ctx, color, points) {
  path(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, color, width, points) {
  path(ctx, points);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function grain(ctx, width, height, random) {
  const image = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3]) continue;
    const offset = Math.round((random() - 0.5) * 23);
    image.data[i] += offset;
    image.data[i + 1] += Math.round(offset * 0.89);
    image.data[i + 2] += Math.round(offset * 0.71);
  }
  ctx.putImageData(image, 0, 0);
}

function windowAndRadiator(ctx, floor) {
  rect(ctx, '#7f7663', 149, 27, 83, 59);
  rect(ctx, '#4f625a', 153, 30, 75, 53);
  rect(ctx, '#f4ddaa', 155, 32, 71, 49);
  shape(ctx, '#dfc887', [[155, 70], [166, 61], [178, 63], [191, 55], [210, 61], [226, 58], [226, 81], [155, 81]]);
  for (let x = 155; x < 226; x += 3) {
    const y = Math.max(55, 68 - Math.sin(x * 0.42 + floor) * 6 + floor * 2);
    rect(ctx, x % 2 ? '#a8ae76' : '#b6b47b', x, Math.round(y), 3, 81 - y);
  }
  rect(ctx, '#eee2c7', 153, 30, 4, 50);
  rect(ctx, '#c9bea5', 188, 30, 4, 51);
  rect(ctx, '#fff1cb', 188, 30, 1, 50);
  rect(ctx, '#efdfb3', 154, 47, 74, 3);
  stroke(ctx, '#f5edce', 2, [[208, 32], [225, 29], [225, 79], [208, 80], [208, 32]]);
  rect(ctx, '#f2dfb8', 147, 81, 87, 3);
  rect(ctx, '#9d8f75', 147, 84, 87, 3);
  stroke(ctx, '#3c4a44', 3, [[229, 105], [225, 94], [216, 94], [157, 94], [154, 99], [154, 107]]);
  rect(ctx, '#423e38', 164, 91, 54, 15);
  for (let x = 166; x < 217; x += 5) {
    rect(ctx, '#77796b', x, 90, 3, 15);
    rect(ctx, '#9a947c', x, 90, 1, 14);
  }
  rect(ctx, '#615d50', 164, 105, 54, 2);
}

function mailboxes(ctx, paint) {
  shape(ctx, paint.shade, [[79, 65], [124, 69], [124, 99], [79, 96]]);
  shape(ctx, '#596e68', [[81, 61], [123, 66], [123, 97], [81, 92]]);
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const x = 83 + column * 10;
      const y = 65 + row * 13 + Math.floor(column * 1.25);
      rect(ctx, row ? '#697872' : '#7b887e', x, y, 8, 10);
      rect(ctx, '#292f2a', x + 1, y + 2, 6, 1);
      rect(ctx, '#b6b2a2', x + (column % 2) + 2, y + 5, 2, 2);
      rect(ctx, '#464941', x + 6, y + 7, 1, 1);
    }
  }
  stroke(ctx, '#a2a08c', 1, [[81, 61], [123, 66]]);
}

const interpolate = (from, to, amount) => Math.round(from + (to - from) * amount);
const onLine = (from, to, amount) => [interpolate(from[0], to[0], amount), interpolate(from[1], to[1], amount)];

function flight(ctx, upperLeft, upperRight, lowerLeft, lowerRight, paint, up, capped) {
  const outline = [upperLeft, upperRight, lowerRight, lowerLeft];
  shape(ctx, capped ? '#7c7361' : '#403a32', outline);
  for (let i = 0; i < 9; i += 1) {
    const top = (i / 9) ** 1.32;
    const front = ((i + 0.69) / 9) ** 1.32;
    const bottom = ((i + 1) / 9) ** 1.32;
    const a = onLine(upperLeft, lowerLeft, top);
    const b = onLine(upperRight, lowerRight, top);
    const c = onLine(upperLeft, lowerLeft, front);
    const d = onLine(upperRight, lowerRight, front);
    const e = onLine(upperLeft, lowerLeft, bottom);
    const f = onLine(upperRight, lowerRight, bottom);
    if (capped) {
      if (i % 2 === 0) stroke(ctx, '#615a4e', 1, [a, b]);
    } else {
      const tread = up ? '#9a8c76' : i < 4 ? '#5d584e' : '#84796a';
      shape(ctx, tread, [a, b, d, c]);
      shape(ctx, up ? '#625649' : '#514b43', [c, d, f, e]);
      stroke(ctx, up ? '#bfa98c' : '#968778', 1, up ? [c, d] : [a, b]);
      rect(ctx, '#625749', a[0] + 10 + (i * 13) % 25, a[1] + 2, 4, 1);
    }
  }
  const [from, to] = up ? [upperLeft, lowerLeft] : [upperRight, lowerRight];
  const farTop = [from[0], from[1] - 18];
  const nearTop = [to[0], to[1] - 27];
  for (let i = 0; i <= 7; i += 1) {
    const amount = i / 7;
    const a = onLine(farTop, nearTop, amount);
    const b = onLine(from, to, amount);
    stroke(ctx, paint.shade, 4, [a, b]);
    stroke(ctx, paint.rail, 2, [a, b]);
    rect(ctx, '#2d3830', b[0] - 2, b[1], 5, 2);
  }
  stroke(ctx, '#45332b', 6, [farTop, nearTop]);
  stroke(ctx, '#986c4c', 3, [farTop, nearTop]);
  if (capped) {
    const end = [upperRight[0], upperRight[1] - 18];
    stroke(ctx, paint.rail, 3, [[end[0], end[1]], upperRight]);
    stroke(ctx, '#8f7153', 4, [farTop, end]);
  }
}

function room(ctx, stairwell, random) {
  const { paint, floor, topFloor, contents } = stairwell;
  const { back, leftRail, rightRail, railEnd, front } = stairwellLayout;
  const leftWall = [[0, 0], [85, 17], [85, back], [0, 182]];
  const rightWall = [[296, 17], [384, 0], [384, 187], [296, back]];
  rect(ctx, '#493e37', 0, 0, 384, 216);
  shape(ctx, '#756f66', [[0, 0], [384, 0], [296, 19], [85, 19]]);
  rect(ctx, paint.plaster, 85, 18, 212, 92);
  rect(ctx, '#9f9989', 85, 18, 212, 5);
  rect(ctx, paint.lit, 85, 64, 212, 45);
  rect(ctx, paint.wall, 85, 104, 212, 6);
  shape(ctx, '#9f9888', leftWall);
  shape(ctx, '#ada396', rightWall);
  shape(ctx, paint.shade, [[0, 78], [85, 64], [85, back], [0, 182]]);
  shape(ctx, paint.wall, [[296, 64], [384, 83], [384, 187], [296, back]]);
  stroke(ctx, paint.lit, 1, [[0, 78], [85, 64], [296, 64], [384, 83]]);
  stroke(ctx, '#574e42', 4, [[0, 181], [85, back], [296, back], [384, 184]]);
  stroke(ctx, '#b4a998', 2, [[60, 16], [107, 24], [282, 24], [311, 18]]);
  stroke(ctx, '#a19a8c', 1, [[286, 21], [283, 44], [283, 77], [292, 80], [292, 106]]);
  rect(ctx, '#88816f', 278, 40, 12, 15);
  rect(ctx, '#bbb09a', 278, 40, 10, 13);
  rect(ctx, '#8b7d69', 282, 43, 4, 1);
  shape(ctx, '#ded1af29', [[0, 8], [36, 19], [55, 40], [53, 61], [23, 63], [16, 70], [0, 66]]);
  shape(ctx, '#493d3225', [[331, 28], [359, 18], [384, 14], [384, 67], [373, 64], [369, 49], [345, 44]]);
  shape(ctx, '#e9d5a329', [[232, 62], [249, 68], [267, 72], [275, 79], [265, 83], [248, 76]]);
  for (let i = 0; i < 40; i += 1) {
    const x = Math.floor(random() * 384);
    const y = 25 + Math.floor(random() * 69);
    rect(ctx, i % 3 ? '#47453528' : '#f6edc54f', x, y, 1 + i % 4, 1);
  }

  const landing = [[85, back], [296, back], [384, 195], [384, front], [0, front], [0, 192]];
  shape(ctx, '#928572', landing);
  ctx.save();
  path(ctx, landing);
  ctx.clip();
  for (let x = 62; x < 327; x += 29) stroke(ctx, '#73675b', 1, [[x, back], [Math.round(191 + (x - 191) * 1.65), front]]);
  for (const y of [117, 131, 151, 179, 203]) {
    rect(ctx, '#796e60', 0, y, 384, 1);
    rect(ctx, '#a1927d', 0, y + 1, 384, 1);
  }
  const shade = ctx.createLinearGradient(0, back, 0, front);
  shade.addColorStop(0, '#48433600');
  shade.addColorStop(1, '#372a286e');
  rect(ctx, shade, 0, back, 384, front - back);
  ctx.restore();

  windowAndRadiator(ctx, floor);
  if (floor === 1) mailboxes(ctx, paint);
  ctx.save();
  ctx.translate(245 + (stairwell.entrance % 2) * 3, 34);
  ctx.rotate((floor % 2 ? -1 : 1) * 0.08);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stroke(ctx, paint.ink, 4, digits[floor - 1]);
  stroke(ctx, '#f4d9a44a', 1, digits[floor - 1].slice(0, 3));
  ctx.restore();
  if (contents.mark) {
    ctx.save();
    ctx.translate(317, 45);
    for (const line of wallMarks[contents.mark]) stroke(ctx, '#443d397b', 1.3, line);
    ctx.restore();
  }

  flight(ctx, [50, 116], [leftRail - 10, 110], [24, 180], [leftRail, railEnd], paint, false, false);
  flight(ctx, [272, 82], [324, 74], [rightRail, railEnd], [348, 181], paint, true, topFloor);
  shape(ctx, '#635b51', [[0, 186], [24, 180], [leftRail, railEnd], [111, front], [0, front]]);
  shape(ctx, '#61594f', [[rightRail, railEnd], [348, 181], [384, 186], [384, front], [273, front]]);
  rect(ctx, '#4c4039', 0, front, 384, 10);
  rect(ctx, '#6c5c4d', 111, front, 162, 2);
  if (floor === 1) {
    rect(ctx, '#71624a', 166, 186, 50, 16);
    for (let y = 187; y < 202; y += 3) rect(ctx, '#8d7655', 168, y, 46, 1);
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
  const beamStart = [[154, 51], [225, 52]];
  const beamEnd = [[171, 193], [325, 198]];
  const beam = layer('light', width, height, (ctx) => {
    const gradient = ctx.createLinearGradient(189, 61, 236, 199);
    gradient.addColorStop(0, '#ffd89605');
    gradient.addColorStop(0.47, '#ffcd8d31');
    gradient.addColorStop(1, '#ffbc6003');
    shape(ctx, gradient, [beamStart[0], beamStart[1], beamEnd[1], beamEnd[0]]);
    shape(ctx, '#ffe2a32a', [[164, 56], [186, 59], [270, 180], [217, 188]]);
    shape(ctx, '#ffdc9c1c', [[194, 53], [220, 54], [320, 188], [281, 183]]);
    ctx.save();
    path(ctx, [beamStart[0], beamStart[1], beamEnd[1], beamEnd[0]]);
    ctx.clip();
    for (let i = 0; i < 1250; i += 1) {
      const x = 150 + Math.floor(random() * 182);
      const y = 53 + Math.floor(random() * 147);
      rect(ctx, i % 3 ? '#ffdda027' : '#694e3522', x, y, 1, 1);
    }
    ctx.restore();
  }).setOrigin(0).setDepth(height + 1);
  const dust = scene.add.graphics().setDepth(height + 2);
  const motes = Array.from({ length: 32 }, () => ({ lateral: random(), height: random(), phase: random() * 6.28,
    speed: 0.022 + random() * 0.034, size: random() < 0.22 ? 2 : 1 }));
  let elapsed = 0;
  const phase = key * 0.47;

  function advance(delta) {
    elapsed += delta / 1000;
    beam.setAlpha(0.77 + 0.13 * Math.sin(elapsed * 1.51 + phase) + 0.08 * Math.cos(elapsed * 0.76));
    dust.clear();
    for (const mote of motes) {
      const progress = (mote.height + elapsed * mote.speed) % 1;
      const y = 61 + progress * 132;
      const left = 158 + progress * 22;
      const right = 220 + progress * 96;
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
      ctx.translate(index === 0 ? 166 : 215, 83);
      ctx.scale(0.64, 0.64);
      object(ctx, kind);
      ctx.restore();
    }
    grain(ctx, size.width, size.height, random);
  }).setOrigin(0);
  for (const [side, { x, y }] of Object.entries(stairwellLayout.furniture)) {
    const kind = contents[side];
    layer(side, 44, 36, (ctx) => {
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
