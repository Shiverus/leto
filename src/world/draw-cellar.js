import { grain, randomFrom, rect, shape, stroke } from './interior-pixels.js';
import { cellarLayout } from './locations.js';

const boards = ['#695039', '#78583d', '#614934', '#6f5137', '#805e40'];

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
  rect(ctx, '#3f352c', x + 1, top + 1, width + 2, height);
  rect(ctx, '#302822', x, top, width, height);
  for (let i = 0; i < 5; i += 1) {
    const plank = x + 1 + i * 4;
    const color = boards[(i + variant) % boards.length];
    rect(ctx, color, plank, top + 2, 3, height - 3);
    rect(ctx, '#c28a5745', plank + 1, top + 6 + Math.floor(random() * 18), 1, 8 + i % 3);
    rect(ctx, '#35281e68', plank + 2, top + 10 + i, 1, 22);
  }
  for (const brace of [top + 6, bottom - 11]) {
    rect(ctx, '#806344', x + 1, brace, width - 2, 4);
    rect(ctx, '#b08c5e', x + 2, brace, width - 4, 1);
    rect(ctx, '#4a382a', x + 2, brace + 3, width - 4, 1);
    rect(ctx, '#938171', x + width - 4, brace + 1, 3, 2);
  }
  rect(ctx, '#574434', x, top, width, 2);
  rect(ctx, '#8d6c4b', x + 1, top, width - 2, 1);
  rect(ctx, '#34332c', x + 3, top + 18, 7, 3);
  rect(ctx, '#96907e', x + 4, top + 18, 4, 1);
  rect(ctx, '#272929', x + 4, top + 21, 3, 4);
  rect(ctx, '#877254', x + 5, top + 22, 2, 2);
  rect(ctx, '#ddc59a66', x + width - 8, top + 12, 4 + variant % 2, 1);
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
  const { x, y, length, width: aisleWidth, doorHeight, stairs: flight } = cellarLayout;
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
  for (let doorX = x + 14, index = 0; doorX < end - 35; doorX += 47, index += 1) {
    storageDoor(ctx, doorX, y, index, random);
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

  // The near wall is cut away on the camera side of the corridor.
  rect(ctx, '#494238', x - 3, bottom, length + 7, 7);
  rect(ctx, '#716453', x - 3, bottom, length + 7, 2);
  rect(ctx, '#333029', x - 3, bottom + 6, length + 7, 16);
  for (let pier = x + 19; pier < end - 15; pier += 47) {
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
    lightPool(ctx, lamp, y + 15, 48, 24, '#e2ae6e3f', '#e2ae6e00');
    lightPool(ctx, lamp, wallTop + 17, 26, 22, '#edb77348', '#edb77300');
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
      rect(ctx, '#231a2749', 0, 0, width, height);
      ctx.globalCompositeOperation = 'destination-out';
      for (const lamp of lamps) lightPool(ctx, lamp, cellarLayout.y + 10, 62, 52, '#000000ab', '#00000000');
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
