import { grain, randomFrom, rect, shape, stroke } from './interior-pixels.js';
import { cellarLayout } from './locations.js';

const wood = [
  ['#695039', '#78583d', '#614934', '#6f5137', '#805e40'],
  ['#69634e', '#68624f', '#595342', '#70634c', '#5f5d4c'],
  ['#614335', '#77503f', '#684635', '#694b3a', '#755443'],
];

function lightPool(ctx, x, y, width, height, inner, outer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, inner);
  glow.addColorStop(1, outer);
  rect(ctx, glow, -1, -1, 2, 2);
  ctx.restore();
}

function storageDoor(ctx, x, bottom, variant, random) {
  const { doorWidth: width, doorHeight: height } = cellarLayout;
  const top = bottom - height;
  const boards = wood[variant % wood.length];
  rect(ctx, '#3f352c', x + 1, top + 1, width + 2, height);
  rect(ctx, '#302822', x, top, width, height);
  for (let i = 0; i < 5; i += 1) {
    const plank = x + 1 + i * 4;
    const color = boards[(i + variant) % boards.length];
    rect(ctx, color, plank, top + 2, 3, height - 3);
    rect(ctx, '#c28a5745', plank + 1, top + 6 + Math.floor(random() * 18), 1, 8 + i % 3);
    rect(ctx, '#35281e68', plank + 2, top + 10 + i, 1, 22);
  }
  for (const brace of [top + 6 + variant % 3, bottom - 11 - variant % 4]) {
    rect(ctx, '#806344', x + 1, brace, width - 2, 4);
    rect(ctx, '#b08c5e', x + 2, brace, width - 4, 1);
    rect(ctx, '#4a382a', x + 2, brace + 3, width - 4, 1);
    rect(ctx, '#938171', x + width - 4, brace + 1, 3, 2);
  }
  rect(ctx, '#574434', x, top, width, 2);
  rect(ctx, '#8d6c4b', x + 1, top, width - 2, 1);
  if (variant % 3 === 2) stroke(ctx, '#886141', 3, [[x + 3, bottom - 13], [x + width - 4, top + 13]]);
  const latchX = x + (variant % 2 ? width - 10 : 3);
  const latchY = top + 17 + variant % 5;
  rect(ctx, '#34332c', latchX, latchY, 7, 3);
  rect(ctx, '#96907e', latchX + 1, latchY, 4, 1);
  rect(ctx, '#272929', latchX + 1, latchY + 3, 3, 4);
  rect(ctx, '#877254', latchX + 2, latchY + 4, 2, 2);
  rect(ctx, '#ddc59a66', x + width - 8, top + 12, 4 + variant % 2, 1);
}

function cobweb(ctx, x, y, side) {
  const point = (dx, dy) => [x + side * dx, y + dy];
  for (const end of [point(16, 0), point(15, 7), point(11, 12), point(4, 15)]) {
    stroke(ctx, '#c4b8a885', 0.75, [point(0, 0), end]);
  }
  for (const width of [6, 11, 15]) {
    stroke(ctx, '#b9afa47b', 0.7, [point(width, 0), point(width - 1, width * 0.42),
      point(width * 0.65, width * 0.73), point(width * 0.25, width)]);
  }
}

function sacks(ctx, x, y) {
  for (const [dx, dy, color] of [[7, -2, '#61513c'], [0, 0, '#817056']]) {
    const px = x + dx;
    const py = y + dy;
    shape(ctx, '#322a24', [[px - 8, py], [px + 9, py - 1], [px + 13, py + 3], [px - 7, py + 3]]);
    shape(ctx, color, [[px - 6, py], [px - 6, py - 7], [px - 2, py - 13], [px + 2, py - 12],
      [px + 6, py - 5], [px + 6, py], [px + 3, py + 2], [px - 4, py + 2]]);
    rect(ctx, '#a78d67', px - 2, py - 12, 4, 1);
    stroke(ctx, '#b39c7561', 1, [[px - 3, py - 8], [px - 4, py - 3], [px - 2, py - 1]]);
  }
}

function rubbish(ctx, x, y) {
  shape(ctx, '#352d27', [[x - 10, y - 2], [x - 4, y - 7], [x + 5, y - 5], [x + 12, y - 1], [x + 6, y + 2], [x - 7, y + 1]]);
  shape(ctx, '#8b7b64', [[x - 6, y - 3], [x - 4, y - 7], [x + 2, y - 5], [x, y - 3], [x - 4, y - 1]]);
  shape(ctx, '#736444', [[x + 1, y - 1], [x + 7, y - 4], [x + 11, y - 2], [x + 7, y + 1]]);
  rect(ctx, '#726d5b', x - 11, y + 1, 4, 2);
  rect(ctx, '#55432f', x + 13, y, 3, 2);
}

function stairs(ctx) {
  const { stairs: flight } = cellarLayout;
  rect(ctx, '#453e34', flight.x - 3, flight.y - 3, flight.length + 3, flight.width + 6);
  for (let step = 0; step < 7; step += 1) {
    const x = flight.x + step * 6;
    rect(ctx, step < 3 ? '#807260' : '#6a5d4d', x, flight.y, 6, flight.width);
    rect(ctx, '#494034', x + 4, flight.y, 2, flight.width);
    rect(ctx, '#aa9177', x + 3, flight.y, 1, flight.width);
    rect(ctx, '#352d2863', x, flight.y + 4 + step * 3 % 18, 2, 6);
  }
  for (const y of [flight.y - 2, flight.y + flight.width]) {
    rect(ctx, '#382f29', flight.x - 2, y, flight.length + 4, 3);
    rect(ctx, '#846947', flight.x - 2, y, flight.length + 4, 1);
    for (const x of [flight.x - 2, flight.x + 13, flight.x + 28, flight.x + flight.length - 1]) {
      rect(ctx, '#4c3c2f', x, y - 3, 3, 5);
      rect(ctx, '#a18159', x, y - 3, 2, 1);
    }
  }
  rect(ctx, '#686052', flight.x - 4, flight.y, 4, flight.width);
  rect(ctx, '#9b846b', flight.x - 1, flight.y + 5, 1, flight.width - 10);
}

function corridor(ctx, width, height, lamps) {
  const { x, y, length, width: aisleWidth, doors, doorHeight, stairs: flight } = cellarLayout;
  const end = x + length;
  const bottom = y + aisleWidth;
  const wallTop = y - doorHeight - 7;
  const random = randomFrom(2002);
  rect(ctx, '#242329', 0, 0, width, height);
  rect(ctx, '#1c1c21', x - 8, wallTop - 2, length + 18, bottom - wallTop + 28);
  rect(ctx, '#6d614f', x - 3, wallTop, length + 7, y - wallTop);
  rect(ctx, '#95826a', x - 3, wallTop, length + 7, 4);
  rect(ctx, '#514a3e', x - 3, wallTop + 4, length + 7, 3);
  rect(ctx, '#504838', x - 3, y - 5, length + 7, 5);
  for (let i = 0; i < length / 2; i += 1) {
    const px = x + Math.floor(random() * length);
    const py = wallTop + 7 + Math.floor(random() * (y - wallTop - 9));
    rect(ctx, i % 3 ? '#b5a08557' : '#37362979', px, py, 1 + i % 3, 1 + i % 2);
  }
  stroke(ctx, '#362f28', 3, [[x - 4, wallTop + 11], [x + 46, wallTop + 11], [x + 50, wallTop + 14], [end + 3, wallTop + 14]]);
  stroke(ctx, '#a6967d', 1, [[x - 4, wallTop + 10], [x + 46, wallTop + 10], [x + 50, wallTop + 13], [end + 3, wallTop + 13]]);
  for (const [index, doorX] of doors.entries()) {
    storageDoor(ctx, doorX, y, index, random);
    if ([0, 3, 6, 8].includes(index)) cobweb(ctx, doorX + (index % 2 ? 24 : -2), wallTop + 4, index % 2 ? -1 : 1);
  }

  const concrete = ctx.createLinearGradient(0, y, 0, bottom);
  concrete.addColorStop(0, '#5c4f42');
  concrete.addColorStop(0.45, '#635b4e');
  concrete.addColorStop(1, '#4d463d');
  rect(ctx, concrete, x, y, length, aisleWidth);
  for (let i = 0; i < length * 2; i += 1) {
    const px = x + Math.floor(random() * (length - 3));
    const py = y + Math.floor(random() * (aisleWidth - 1));
    rect(ctx, i % 3 ? '#a8906c36' : '#3c342f65', px, py, 1 + i % 3, 1);
  }
  for (let fx = x + 45; fx < end - 12; fx += 107) {
    const dy = Math.floor(random() * 12);
    stroke(ctx, '#423932', 1, [[fx - 15, y + 11 + dy], [fx - 7, y + 16 + dy],
      [fx - 1, y + 14 + dy], [fx + 3, y + 19 + dy], [fx + 17, y + 23 + dy]]);
  }
  sacks(ctx, doors[1] + 25, y + 6);
  rubbish(ctx, doors[3] + 29, y + 4);
  sacks(ctx, doors[5] - 7, y + 5);
  rubbish(ctx, doors[7] + 8, bottom - 5);

  // The near wall is cut away on the camera side of the corridor.
  rect(ctx, '#494238', x - 3, bottom, length + 7, 7);
  rect(ctx, '#716453', x - 3, bottom, length + 7, 2);
  rect(ctx, '#333029', x - 3, bottom + 6, length + 7, 16);
  for (const doorX of doors) {
    const pier = doorX + 5;
    rect(ctx, '#565042', pier, bottom + 2, 3, 17);
    rect(ctx, '#645341', pier + 7, bottom + 2, 19, 4);
    rect(ctx, '#78644b', pier + 7, bottom + 2, 19, 1);
  }
  rect(ctx, '#64584b', end, y - 9, 6, aisleWidth + 16);
  rect(ctx, '#8b7861', end + 1, y - 9, 2, aisleWidth + 14);
  rect(ctx, '#3f372d', end + 6, y - 9, 4, aisleWidth + 16);
  rect(ctx, '#4b463c', end - 5, y, 5, aisleWidth);
  shape(ctx, '#312c294c', [[end - 22, bottom], [end - 7, y], [end, y], [end, bottom]]);
  stairs(ctx);
  rect(ctx, '#3e362f55', flight.x + flight.length, y, 3, aisleWidth);

  for (const lamp of lamps) {
    lightPool(ctx, lamp, y + 15, 43, 22, '#da9f6737', '#da9f6700');
    lightPool(ctx, lamp, wallTop + 17, 24, 18, '#dca3683c', '#dca36800');
    rect(ctx, '#564636', lamp - 5, wallTop + 15, 10, 3);
    rect(ctx, '#cea474', lamp - 4, wallTop + 18, 8, 2);
    rect(ctx, '#f4d7a7', lamp - 2, wallTop + 18, 4, 1);
  }
  grain(ctx, width, height, random);
}

export function drawCellar(scene, location) {
  const { width, height } = location.size;
  const lamps = [];
  for (let x = cellarLayout.x + 26; x < cellarLayout.x + cellarLayout.length - 35; x += 136) lamps.push(x);
  const layers = [
    { name: 'corridor', depth: 0, draw: (ctx) => corridor(ctx, width, height, lamps) },
    { name: 'shade', depth: height + 1, draw: (ctx) => {
      rect(ctx, '#17131d76', 0, 0, width, height);
      ctx.globalCompositeOperation = 'destination-out';
      for (const lamp of lamps) lightPool(ctx, lamp, cellarLayout.y + 10, 51, 40, '#00000094', '#00000000');
      ctx.globalCompositeOperation = 'source-over';
    } },
  ];
  const keys = layers.map(({ name, depth, draw }) => {
    const key = `${location.key}-${name}`;
    const texture = scene.textures.createCanvas(key, width, height);
    draw(texture.getContext());
    texture.refresh();
    scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
    return key;
  });
  scene.events.once('shutdown', () => {
    for (const key of keys) scene.textures.remove(key);
  });
}
