import { grain, onLine, path, randomFrom, rect, shape, stroke } from './interior-pixels.js';
import { cellarLayout } from './locations.js';

const boards = ['#60432b', '#735235', '#573c29', '#66472e', '#795538', '#694a32'];

function storageDoors(ctx, topNear, topFar, floorNear, floorFar, offset) {
  const point = (along, height) => onLine(onLine(topNear, topFar, along), onLine(floorNear, floorFar, along), height);
  const panel = (color, from, to, top, bottom) => shape(ctx, color, [
    point(from, top), point(to, top), point(to, bottom), point(from, bottom),
  ]);
  panel('#695748', 0, 1, 0, 1);
  panel('#483426', 0, 1, 0.08, 0.99);
  const doors = [0, 0.3, 0.56, 0.77, 0.94];
  for (let door = 0; door < doors.length - 1; door += 1) {
    const from = doors[door] + 0.014;
    const to = doors[door + 1] - 0.01;
    const width = (to - from) / 6;
    panel('#35251d', from - 0.006, to + 0.009, 0.14, 0.99);
    for (let board = 0; board < 6; board += 1) {
      const start = from + board * width;
      panel(boards[(board + door + offset) % boards.length], start, start + width - 0.003, 0.17, 0.98);
      stroke(ctx, '#332b22', 1, [point(start + width - 0.003, 0.2), point(start + width - 0.003, 0.96)]);
    }
    panel('#876544', from, to, 0.2, 0.246);
    panel('#82603e', from, to, 0.68, 0.736);
    panel('#412d21', from, to, 0.739, 0.75);
    panel('#292c2a', from + width * 0.3, from + width * 2.1, 0.37, 0.42);
    panel('#756250', from + width * 0.5, from + width * 1.82, 0.376, 0.392);
    for (const height of [0.27, 0.77]) {
      panel('#3e3c34', to - width, to, height, height + 0.032);
      const [x, y] = point(to - width / 2, height + 0.01);
      rect(ctx, '#b49667', x, y, 1, 1);
    }
  }
  stroke(ctx, '#997c58', 2, [point(0, 0.09), point(1, 0.09)]);
  stroke(ctx, '#352c25', 2, [point(0, 0.99), point(1, 0.99)]);
}

function corridor(ctx, width, height) {
  const { back, stairs, front, sides } = cellarLayout;
  const rear = sides[0];
  const near = sides.at(-1);
  const random = randomFrom(2002);
  rect(ctx, '#2e2925', 0, 0, width, height);
  shape(ctx, '#615041', [[0, 0], [width, 0], [rear.right, 52], [rear.left, 52]]);
  shape(ctx, '#403830', [[0, 0], [89, 0], [179, 52], [rear.left, 52]]);
  shape(ctx, '#3d342d', [[293, 0], [width, 0], [rear.right, 52], [204, 52]]);

  rect(ctx, '#615446', rear.left - 3, 52, rear.right - rear.left + 6, back - 51);
  rect(ctx, '#493e34', rear.left, back - 5, rear.right - rear.left, 6);
  shape(ctx, '#463c32', [[180, 65], [186, 66], [190, 74], [188, 82], [182, 79]]);
  shape(ctx, '#504336', [[203, 79], [217, 76], [219, 85], [204, 87]]);
  rect(ctx, '#716351', 216, 52, 3, back - 52);

  const floor = [[rear.left, back], [rear.right, back], [near.right, stairs], [near.right, front],
    [near.left, front], [near.left, stairs]];
  shape(ctx, '#53483d', floor);
  ctx.save();
  path(ctx, floor);
  ctx.clip();
  const falloff = ctx.createLinearGradient(0, back, 0, front);
  falloff.addColorStop(0, '#8a755b45');
  falloff.addColorStop(0.57, '#69544203');
  falloff.addColorStop(1, '#271f2588');
  rect(ctx, falloff, 100, back, 184, front - back);
  for (let i = 0; i < 380; i += 1) {
    const x = 123 + Math.floor(random() * 138);
    const y = back + Math.floor(random() * (stairs - back));
    rect(ctx, i % 3 ? '#9b836139' : '#30282065', x, y, 1 + i % 3, 1);
  }
  stroke(ctx, '#322b27', 1, [[207, 106], [211, 127], [207, 139], [215, 152], [216, 166]]);
  ctx.restore();

  // Project the vertical jambs beyond the frame so the closest doors are cropped.
  const wallEdge = -28;
  const wallBase = back + Math.round((stairs - back) * (rear.left - wallEdge) / (rear.left - near.left));
  storageDoors(ctx, [wallEdge, -84], [rear.left, 52], [wallEdge, wallBase], [rear.left, back], 0);
  storageDoors(ctx, [width - wallEdge, -84], [rear.right, 52], [width - wallEdge, wallBase], [rear.right, back], 2);

  stroke(ctx, '#242423', 3, [[71, 0], [154, 41], [180, 51]]);
  stroke(ctx, '#7d7264', 1, [[71, 0], [154, 41], [180, 51]]);
  stroke(ctx, '#262322', 3, [[308, 0], [232, 40], [209, 52]]);
  stroke(ctx, '#8c7964', 1, [[308, 0], [232, 40], [209, 52]]);
  for (const [x, y, size] of [[192, 44, 8], [199, 24, 13]]) {
    const glow = ctx.createRadialGradient(x, y, 1, x, y, size * 3.4);
    glow.addColorStop(0, '#f7cca692');
    glow.addColorStop(0.36, '#e7bb7827');
    glow.addColorStop(1, '#e7bb7800');
    rect(ctx, glow, x - size * 4, y - size * 3, size * 8, size * 7);
    rect(ctx, '#362f28', x - size / 2 - 2, y - 4, size + 4, 4);
    rect(ctx, '#c4a47d', x - size / 2, y - 1, size, 3);
    rect(ctx, '#f2d9ab', x - size / 2 + 2, y, size - 4, 2);
  }

  for (let y = stairs; y < front; y += 7) {
    rect(ctx, '#645548', near.left, y, near.right - near.left, 5);
    rect(ctx, '#352f29', near.left, y + 5, near.right - near.left, 2);
    rect(ctx, '#83705a', near.left, y + 4, near.right - near.left, 1);
  }
  for (const x of [near.left, near.right]) {
    rect(ctx, '#292622', x - 2, stairs - 3, 4, 18);
    rect(ctx, '#53483d', x - 2, front - 23, 4, 25);
    stroke(ctx, '#7f664d', 3, [[x, stairs - 4], [x, front - 18]]);
  }
  rect(ctx, '#342b26', 0, front, width, height - front);
  grain(ctx, width, height, random);
}

export function drawCellar(scene, location) {
  const { width, height } = location.size;
  const names = ['corridor', 'shade'];
  const draw = [corridor, (ctx) => {
    const shade = ctx.createRadialGradient(192, 106, 20, 192, 114, 211);
    shade.addColorStop(0, '#231a2514');
    shade.addColorStop(0.62, '#2119223a');
    shade.addColorStop(1, '#1b162290');
    rect(ctx, shade, 0, 0, width, height);
  }];
  const keys = names.map((name, index) => {
    const key = `cellar-interior-${name}`;
    const texture = scene.textures.createCanvas(key, width, height);
    draw[index](texture.getContext(), width, height);
    texture.refresh();
    scene.add.image(0, 0, key).setOrigin(0).setDepth(index === 0 ? 0 : height + 1);
    return key;
  });
  scene.events.once('shutdown', () => {
    for (const key of keys) scene.textures.remove(key);
  });
}
