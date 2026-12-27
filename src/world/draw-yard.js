import { applyEveningLight, shadeKey } from './evening-light.js';
import { getBallPosition, getPigeonPosition, isNettleCut } from './locations.js';
import { hopscotchRows } from './hopscotch.js';
import { updateNettleArt } from './nettle-effects.js';
import { YardWind, windSheet } from './yard-wind.js';
import { yardManholes } from './yard-objects.js';

const art = import.meta.glob('../assets/yard/*.png', {
  eager: true, query: '?url', import: 'default',
});

const textureKey = (name) => `yard-${name}`;
const groundKey = textureKey('terrain');
const spriteSheets = {
  'nettle-cut': { frameWidth: 57, frameHeight: 54 },
  'nettle-wide-cut': { frameWidth: 59, frameHeight: 56 },
  'chess-player': { frameWidth: 55, frameHeight: 43 },
  'football-boy': { frameWidth: 28, frameHeight: 24 },
  'cellar-opening': { frameWidth: 187, frameHeight: 141 },
  'cellar-lock': { frameWidth: 12, frameHeight: 12 },
};

export function preloadYard(scene) {
  for (const [path, url] of Object.entries(art)) {
    const name = path.split('/').at(-1).replace('.png', '');
    const key = textureKey(name);
    if (scene.textures.exists(key)) continue;
    if (spriteSheets[name]) scene.load.spritesheet(key, url, spriteSheets[name]);
    else scene.load.image(key, url);
  }
}

function image(scene, name) {
  return scene.textures.get(textureKey(name)).getSourceImage();
}

function roundedRect(ctx, { x, y, width, height, radius }, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function inset({ x, y, width, height, radius }, amount) {
  return {
    x: x + amount, y: y + amount,
    width: width - amount * 2, height: height - amount * 2,
    radius: radius - amount,
  };
}

function line(ctx, points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function drawRoad(ctx, location, asphalt, gravel, grass) {
  const { road, courtyard, garageLane, entranceApron, parking } = location;
  roundedRect(ctx, road, '#77796a');
  roundedRect(ctx, inset(road, 2), asphalt);

  // The garage lane joins the ring along the north facade; parking follows
  // the southern bend and runs up to the rear wall of the eastern building.
  ctx.fillStyle = gravel;
  for (const { x, y, width, height } of [garageLane, parking]) {
    ctx.fillRect(x, y, width, height);
  }
  ctx.fillStyle = asphalt;
  ctx.fillRect(entranceApron.x, entranceApron.y, entranceApron.width, entranceApron.height);
  // Gravel spills slightly onto the asphalt at the garage entrance.
  ctx.fillStyle = gravel;
  for (let i = 0; i < garageLane.height; i += 3) {
    const edge = garageLane.x + garageLane.width + Math.round(3 + 4 * Math.sin(i * 0.12));
    ctx.fillRect(garageLane.x + garageLane.width - 1, garageLane.y + i, edge - garageLane.x - garageLane.width + 1, 3);
  }
  ctx.fillStyle = '#a4a08c';
  const rearGarage = location.buildings.find(({ id }) => id === 'garage-south');
  ctx.fillRect(garageLane.x, rearGarage.y - 3, rearGarage.width - garageLane.x, 3);

  // A concrete curb frames the grassy island.
  roundedRect(ctx, inset(courtyard, -5), '#77765c');
  roundedRect(ctx, inset(courtyard, -3), '#c0af8d');
  roundedRect(ctx, courtyard, grass);
  const { x, y, width, height, radius } = courtyard;
  for (let dx = x + radius; dx < x + width - radius; dx += 19) {
    line(ctx, [[dx, y - 4], [dx, y]], '#94896e');
    line(ctx, [[dx, y + height], [dx, y + height + 4]], '#94896e');
  }
  for (let dy = y + radius; dy < y + height - radius; dy += 19) {
    line(ctx, [[x - 4, dy], [x, dy]], '#94896e');
    line(ctx, [[x + width, dy], [x + width + 4, dy]], '#94896e');
  }
}

function drawFootpath(ctx, { width, points }, sand) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, y] = points[i];
    const [nextX, nextY] = points[i + 1];
    ctx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  }
  ctx.lineTo(...points.at(-1));
  ctx.lineWidth = width + 3;
  ctx.strokeStyle = '#a8a165';
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = sand;
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawSandPad(ctx, { x, y, pad: [width, height] }, sand) {
  // Small irregularities make the worn play areas merge with the footpaths.
  ctx.beginPath();
  for (let i = 0; i < 40; i += 1) {
    const angle = i * Math.PI / 20;
    const irregularity = 1 + Math.sin(i * 3.7 + x) * 0.035 + Math.sin(i * 1.3 + y) * 0.04;
    const px = Math.round(x + Math.cos(angle) * width / 2 * irregularity);
    const py = Math.round(y - 2 + Math.sin(angle) * height / 2 * irregularity);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = sand;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(124, 132, 72, 0.3)';
  ctx.stroke();
}

function drawMeadow(ctx, { x, y, width, height }, bloomShift = null) {
  // Small daisies and tufts spread differently across the fixed ground tile.
  let seed = 2002;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 180; i += 1) {
    const cx = Math.round(x + 8 + random() * (width - 16));
    const cy = Math.round(y + 8 + random() * (height - 16));
    const flowers = random() < 0.38;
    for (let j = 0; j < 3 + (i % 4); j += 1) {
      const px = cx + Math.round((random() - 0.5) * 19);
      const py = cy + Math.round((random() - 0.5) * 12);
      if (bloomShift === null) {
        ctx.fillStyle = '#74894e';
        ctx.fillRect(px, py, 1, 3);
        ctx.fillRect(px + 1, py + 1, 2, 1);
        ctx.fillStyle = '#acb86c';
        ctx.fillRect(px - 1, py, 2, 1);
      } else if (flowers) {
        const bloomX = px + bloomShift;
        ctx.fillStyle = '#ece2b7';
        ctx.fillRect(bloomX - 1, py - 2, 3, 1);
        ctx.fillRect(bloomX, py - 3, 1, 3);
        ctx.fillStyle = '#c8a75d';
        ctx.fillRect(bloomX, py - 2, 1, 1);
      }
    }
  }
}

function plantEntranceFlowers(ctx, { x, y, width, height }, sway) {
  const petals = ['#f3e3b6', '#e8c061', '#f2a092', '#ce796c', '#cda4be'];
  let seed = x;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Jitter the clumps so the beds read as planted flowers at game scale.
  for (let row = 10; row < height - 12; row += 7) {
    for (let column = 9; column < width - 8; column += 7) {
      if (random() < 0.1) continue;
      const px = x + column + Math.floor(random() * 7) - 3;
      const py = y + row + Math.floor(random() * 7) - 3;
      const stem = 2 + Math.floor(random() * 4);
      ctx.fillStyle = '#536839';
      ctx.fillRect(px, py - stem, 1, stem + 1);
      ctx.fillRect(px - 2, py - 1, 5, 2);
      ctx.fillStyle = '#98a05b';
      ctx.fillRect(px - 2, py - 2, 2, 1);
      ctx.fillRect(px + 1, py, 2, 1);
      const top = py - stem;
      const bloomX = px + sway;
      if (sway) {
        ctx.fillStyle = '#536839';
        ctx.fillRect(bloomX, top, 1, Math.ceil(stem / 2));
      }
      ctx.fillStyle = petals[Math.floor(random() * petals.length)];
      ctx.fillRect(bloomX - 1, top, 3, 2);
      ctx.fillRect(bloomX, top - 1, 1, 4);
      if (stem >= 4) ctx.fillRect(bloomX - 2, top + 1, 5, 1);
      ctx.fillStyle = '#b9874a';
      ctx.fillRect(bloomX, top, 1, 1);
    }
  }
}

function drawEntranceBeds(ctx, beds, grass) {
  for (const { x, y, width, height } of beds) {
    ctx.fillStyle = '#918970';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = '#d0be9a';
    ctx.fillRect(x + 1, y + 1, width - 2, height - 2);
    ctx.fillStyle = grass;
    ctx.fillRect(x + 3, y + 3, width - 6, height - 6);
    ctx.fillStyle = 'rgba(108, 77, 46, 0.19)';
    ctx.fillRect(x + 3, y + 3, width - 6, height - 6);
    ctx.fillStyle = '#ad966c';
    ctx.fillRect(x + 2, y + height - 3, width - 4, 2);
  }
}

function drawGroundFlowers(scene, location, wind) {
  const meadow = inset(location.courtyard, -5);
  const key = windSheet(scene, 'wind-meadow-flowers', meadow.width, meadow.height, 1, (ctx, index, left) => {
    ctx.translate(left - meadow.x, -meadow.y);
    ctx.beginPath();
    ctx.roundRect(meadow.x, meadow.y, meadow.width, meadow.height, meadow.radius);
    ctx.clip();
    drawMeadow(ctx, location.courtyard, index);
    ctx.globalCompositeOperation = 'destination-out';
    for (const path of location.paths) drawFootpath(ctx, path, '#000');
    for (const prop of location.props) {
      if (prop.pad) drawSandPad(ctx, prop, '#000');
    }
  });
  const flowers = scene.add.image(meadow.x, meadow.y, key, '0').setOrigin(0).setDepth(0.1);
  wind.add('meadow-flowers', flowers, key, 1, meadow.x, meadow.y);
  for (const bed of location.entranceBeds) {
    const key = windSheet(scene, `wind-${bed.id}`, bed.width, bed.height, 1, (ctx, index, left) => {
      ctx.translate(left - bed.x, -bed.y);
      plantEntranceFlowers(ctx, bed, index);
    });
    const flowers = scene.add.image(bed.x, bed.y, key, '0').setOrigin(0).setDepth(0.1);
    wind.add(bed.id, flowers, key, 1, bed.x, bed.y);
  }
}

const chalkDigits = [
  [[2, 0], [0, 2], [0, 6], [2, 8], [4, 7], [5, 3], [4, 0], [2, 0]],
  [[0, 2], [3, 0], [2, 8]],
  [[0, 2], [2, 0], [5, 1], [5, 3], [0, 7], [5, 8]],
  [[0, 0], [4, 0], [5, 2], [2, 4], [5, 5], [4, 8], [0, 7]],
  [[0, 0], [0, 4], [5, 4], [4, 0], [4, 8]],
  [[5, 0], [1, 0], [0, 3], [3, 3], [5, 5], [4, 8], [0, 7]],
  [[4, 0], [1, 1], [0, 5], [1, 8], [4, 8], [5, 6], [3, 4], [0, 5]],
  [[0, 1], [5, 0], [2, 8]],
  [[2, 4], [0, 2], [2, 0], [5, 1], [4, 3], [2, 4], [0, 6], [1, 8], [4, 8], [5, 6], [2, 4]],
  [[4, 5], [1, 5], [0, 3], [1, 0], [4, 0], [5, 3], [4, 6], [1, 8]],
];

function drawChalk(ctx, chalk) {
  const colors = ['#f8df99', '#f5bacd', '#a8edff', '#f6dba7', '#d1efad', '#f6a6a1', '#e7e8bf'];
  for (const [row, { x, y, width, height, cells }] of hopscotchRows(chalk).entries()) {
    const left = x - width / 2;
    const right = x + width / 2;
    const top = y - height / 2;
    const bottom = y + height / 2;
    ctx.globalAlpha = 0.95;
    const color = colors[row];
    const outline = [[left + 1, top], [x - 2, top - 1], [right - 1, top + 1], [right + 1, y + 2],
      [right, bottom], [x + 3, bottom + 1], [left - 1, bottom - 1], [left + 1, y], [left + 1, top]];
    line(ctx, outline, 'rgba(65, 53, 43, 0.35)', 2.6);
    line(ctx, outline, color, 1.6);
    if (cells.length === 2) line(ctx, [[x + 1, top], [x, y - 1], [x - 1, bottom]], color, 1.5);
    for (const { number, x: cx, y: cy } of cells) {
      const digits = String(number).split('').map(Number);
      const scale = 0.82 + number % 3 * 0.13;
      for (const [i, digit] of digits.entries()) {
        const dx = cx - (digits.length === 2 ? 5.5 : 2.5) * scale + i * 6 * scale;
        const dy = cy - 4 * scale + (number % 2 ? 0.5 : -0.5);
        const stroke = chalkDigits[digit].map(([px, py]) => [dx + (px + py * (number % 3 - 1) * 0.12) * scale, dy + py * scale]);
        line(ctx, stroke, 'rgba(65, 53, 43, 0.35)', 2.3);
        line(ctx, stroke, colors[(row + 2) % colors.length], 1.5);
      }
    }
    // Small gaps in the chalk trails let the asphalt grain show through.
    ctx.globalAlpha = 0.28;
    for (let k = 0; k < 7; k++) {
      const px = Math.round(left + (k * 11 + row * 7) % width);
      ctx.fillStyle = color;
      ctx.fillRect(px, Math.round(k % 2 ? top + 1 : bottom - 1), 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

function shadowMask(sprite, tree, sheet) {
  const canvas = document.createElement('canvas');
  canvas.width = sheet?.frameWidth ?? sprite.width;
  canvas.height = sheet?.frameHeight ?? sprite.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sprite, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#393f40';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (tree) {
    // Let small shafts of light through the crown while keeping the trunk solid.
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < canvas.height * 0.8; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const hash = Math.imul(Math.floor(x / 3) + 11, 73)
          ^ Math.imul(Math.floor(y / 3) + 17, 197);
        if (hash % 7 === 0) {
          const alpha = (y * canvas.width + x) * 4 + 3;
          pixels.data[alpha] *= 0.45;
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return canvas;
}

function objectShadows(scene, ctx, location) {
  for (const { id, x, y, width, height } of location.buildings) {
    if (id === 'east-house' || id.endsWith('wall') || id.endsWith('west-fence')) continue;
    const bottom = y + height;
    const long = id === 'north-house';
    const dx = long ? 69 : 27;
    const dy = long ? 39 : 14;
    ctx.fillStyle = 'rgba(57, 53, 49, 0.2)';
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x + width, bottom);
    ctx.lineTo(x + width + dx, bottom + dy);
    ctx.lineTo(x + dx, bottom + dy);
    ctx.closePath();
    ctx.fill();
  }

  const masks = new Map();
  for (const prop of location.props) {
    if (prop.shadow === false || prop.cuttable || ['ball', 'pigeon'].includes(prop.kind)) continue;
    const { x, y, texture, kind, footprint, scale = 1 } = prop;
    const tree = kind === 'tree';
    if (!masks.has(texture)) masks.set(texture, shadowMask(image(scene, texture), tree, spriteSheets[texture]));
    const mask = masks.get(texture);
    const length = tree ? 1.05 : 0.63;
    ctx.save();
    ctx.globalAlpha = tree ? 0.13 : 0.17;
    ctx.transform(1, 0, -length, tree ? -0.47 : -0.29, x, y - 1);
    ctx.scale(scale, scale);
    ctx.drawImage(mask, -Math.floor(mask.width / 2), -mask.height);
    ctx.restore();
    ctx.fillStyle = 'rgba(48, 46, 42, 0.17)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y - 2, tree ? 10 * scale : Math.max(5, footprint[0] / 2),
      Math.max(3, footprint[1] / 3), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createShadeMap(scene, location) {
  const texture = scene.textures.createCanvas(shadeKey, location.size.width, location.size.height);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  for (const prop of location.props.filter(({ kind }) => kind === 'tree')) {
    const mask = shadowMask(image(scene, prop.texture), true);
    ctx.save();
    ctx.globalAlpha = 0.84;
    ctx.transform(1, 0, -1.24, -0.64, prop.x, prop.y);
    ctx.scale(prop.scale ?? 1, prop.scale ?? 1);
    ctx.drawImage(mask, -Math.floor(mask.width / 2), -mask.height);
    ctx.restore();
  }
  const house = location.buildings.find(({ id }) => id === 'north-house');
  const bottom = house.y + house.height;
  const shade = ctx.createLinearGradient(0, bottom, 0, bottom + 92);
  shade.addColorStop(0, 'rgba(50, 53, 68, 0.6)');
  shade.addColorStop(1, 'rgba(50, 53, 68, 0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(house.x, bottom);
  ctx.lineTo(house.x + house.width, bottom);
  ctx.lineTo(house.x + house.width + 150, bottom + 92);
  ctx.lineTo(house.x + 150, bottom + 92);
  ctx.closePath();
  ctx.fill();
  texture.refresh();
}

function createTerrain(scene, location) {
  const { width, height } = location.size;
  const texture = scene.textures.createCanvas(groundKey, width, height);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  const grass = ctx.createPattern(image(scene, 'grass'), 'repeat');
  const asphalt = ctx.createPattern(image(scene, 'asphalt'), 'repeat');
  const gravel = ctx.createPattern(image(scene, 'gravel'), 'repeat');
  const sand = ctx.createPattern(image(scene, 'sand-ground'), 'repeat');

  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, width, height);
  // The space on the other side of the fence is outside the playable yard.
  ctx.fillStyle = 'rgba(47, 61, 45, 0.47)';
  for (const area of location.outsideAreas) ctx.fillRect(area.x, area.y, area.width, area.height);
  drawRoad(ctx, location, asphalt, gravel, grass);
  ctx.save();
  ctx.beginPath();
  const boundary = inset(location.courtyard, -5);
  ctx.roundRect(boundary.x, boundary.y, boundary.width, boundary.height, boundary.radius);
  ctx.clip();
  drawMeadow(ctx, location.courtyard);
  for (const path of location.paths) drawFootpath(ctx, path, sand);
  for (const prop of location.props) {
    if (prop.pad) drawSandPad(ctx, prop, sand);
  }
  ctx.restore();
  for (const path of location.garagePaths) drawFootpath(ctx, path, sand);
  drawEntranceBeds(ctx, location.entranceBeds, grass);
  objectShadows(scene, ctx, location);
  drawChalk(ctx, location.asphaltDetails.chalk);
  texture.refresh();
}

function openGarageTexture(scene, building) {
  const key = textureKey('garages-open');
  if (scene.textures.exists(key)) return key;
  const garage = scene.textures.createCanvas(key, building.width, building.height + 10);
  const ctx = garage.getContext();
  ctx.drawImage(image(scene, building.texture), 0, 0);
  // The sixth bay has open metal leaves and the cluttered workshop from the
  // reference: shelves of oil cans, tools, a workbench, a ladder and offcuts.
  ctx.save();
  ctx.translate(369, 124);
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  rect(0, 0, 54, 43, '#302c29');
  rect(4, 2, 46, 30, '#5b5141');
  rect(4, 2, 46, 2, '#413a33');
  rect(1, 32, 52, 10, '#786548');
  for (let x = 4; x < 52; x += 7) line(ctx, [[27 + (x - 27) * 0.55, 32], [x, 42]], '#514739');
  for (const y of [11, 21, 30]) {
    rect(5, y, 44, 2, '#a08057');
    rect(5, y + 2, 44, 1, '#332e2a');
  }
  const cans = ['#9c896c', '#657c69', '#b65f49', '#b3a181', '#455969', '#c9ac60'];
  for (const [row, y] of [3, 13, 23].entries()) {
    for (let i = 0; i < 8; i += 1) {
      const x = 6 + i * 5 + (row + i) % 2;
      const h = 5 + (i + row * 2) % 3;
      rect(x, y + 7 - h, 3 + i % 2, h, cans[(i * 3 + row) % cans.length]);
      rect(x + 1, y + 6 - h, 2, 1, '#ded1b1');
    }
  }
  rect(29, 13, 11, 8, '#b6ab94');
  rect(30, 14, 9, 6, '#292e2e');
  rect(32, 20, 5, 1, '#696155');
  rect(12, 27, 17, 3, '#947551');
  rect(13, 30, 2, 7, '#4b3e32');
  rect(26, 30, 2, 7, '#4b3e32');
  rect(15, 34, 13, 2, '#bba27b');
  rect(17, 36, 12, 2, '#bba27b');
  rect(20, 31, 7, 3, '#ad523b');
  rect(14, 31, 6, 1, '#bc9d78');
  ctx.strokeStyle = '#22292a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(44, 23, 4, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#817764';
  ctx.beginPath();
  ctx.ellipse(44, 23, 2, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  line(ctx, [[5, 14], [8, 38]], '#b79a72', 2);
  line(ctx, [[1, 14], [4, 38]], '#745a42', 2);
  for (let y = 17; y < 37; y += 5) line(ctx, [[2, y], [7, y]], '#a58862');
  rect(37, 34, 7, 6, '#898775');
  rect(39, 33, 3, 2, '#b6ae94');
  rect(45, 35, 5, 6, '#51634c');
  rect(46, 33, 3, 2, '#818a6a');
  for (const [x, side] of [[0, -1], [54, 1]]) {
    ctx.fillStyle = '#6e3e39';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + side * 8, 9);
    ctx.lineTo(x + side * 8, 53);
    ctx.lineTo(x, 43);
    ctx.closePath();
    ctx.fill();
    line(ctx, [[x, 0], [x + side * 8, 9], [x + side * 8, 53], [x, 43], [x, 0]], '#3e3331', 1);
    line(ctx, [[x + side * 2, 5], [x + side * 2, 45]], '#bc7460');
  }
  ctx.restore();
  garage.refresh();
  return key;
}

export function drawYard(scene, location) {
  if (!scene.textures.exists(groundKey)) createTerrain(scene, location);
  if (!scene.textures.exists(shadeKey)) createShadeMap(scene, location);
  scene.add.image(0, 0, groundKey).setOrigin(0).setDepth(0);
  const wind = new YardWind(scene);
  drawGroundFlowers(scene, location, wind);
  for (const { id, x, y } of yardManholes(location)) {
    scene.add.image(x - 13, y - 8, textureKey('manhole')).setOrigin(0).setDepth(0.2).setName(id);
  }
  for (const building of location.buildings) {
    const { id, x, y, width, height, texture } = building;
    let key = textureKey(texture);
    if (id === 'east-house') {
      key = textureKey('east-roof');
      if (!scene.textures.exists(key)) {
        const roof = scene.textures.createCanvas(key, width, height);
        const ctx = roof.getContext();
        const source = image(scene, texture);
        // Reuse the roof tiles and ventilation shafts at their original scale.
        for (let left = 0; left < width; left += 14) {
          ctx.drawImage(source, 122, 0, 14, height, left, 0, 14, height);
        }
        ctx.drawImage(source, 121, 0, 39, height, Math.round((width - 39) / 2), 0, 39, height);
        ctx.fillStyle = '#494b46';
        ctx.fillRect(0, 0, 2, height);
        ctx.fillStyle = '#ada99a';
        ctx.fillRect(2, 0, 2, height);
        roof.refresh();
      }
    }
    if (id === 'garage-north') key = openGarageTexture(scene, building);
    scene.add.image(x, y + (building.artOffsetY ?? 0), key).setOrigin(0).setDepth(y + height);
  }
  const cuttableSprites = new Map();
  const treeSprites = new Map();
  const balls = new Map();
  const pigeons = [];
  let loft;
  for (const prop of location.props) {
    const { id, x, y, texture, cuttable, kind, footprint, scale = 1 } = prop;
    if (kind === 'cat') continue;
    if (cuttable && isNettleCut(id)) continue;
    const frame = spriteSheets[texture] ? 0 : undefined;
    const sprite = scene.add.image(x, y, textureKey(texture), frame).setOrigin(0).setScale(scale).setDepth(y).setName(id);
    sprite.setPosition(Math.round(x - sprite.displayWidth / 2), Math.round(y - sprite.displayHeight));
    if (kind === 'loft') loft = sprite;
    if (kind === 'pigeon') {
      const position = getPigeonPosition(prop);
      sprite.setOrigin(0.5, 1).setPosition(position.x, position.y).setDepth(position.y);
      const shadow = scene.add.ellipse(position.x, position.y - 1, 12, 4, 0x34382c, 0.25).setDepth(0.5);
      pigeons.push({ prop, sprite, shadow });
    }
    if (kind === 'ball') {
      const position = getBallPosition(prop);
      sprite.setPosition(Math.round(position.x - sprite.width / 2), Math.round(position.y - sprite.height)).setDepth(position.y);
      const shadow = scene.add.ellipse(position.x, position.y - 2, 12, 5, 0x34382c, 0.3).setDepth(0.5);
      balls.set(id, { prop, sprite, shadow });
    }
    if (cuttable) {
      const shadow = scene.add.ellipse(x + 3, y - 2, footprint[0], footprint[1] * 0.68, 0x343e28, 0.25).setDepth(0.5);
      const objects = { sprite, shadow };
      updateNettleArt(prop, objects);
      cuttableSprites.set(id, objects);
    }
    if (kind === 'tree') treeSprites.set(id, sprite);
    wind.addProp(prop, sprite);
  }
  applyEveningLight(scene, location);
  return { cuttableSprites, treeSprites, balls, pigeons, loft, wind };
}
