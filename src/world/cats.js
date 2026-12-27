import { activeSolids } from './locations.js';
import { pixelLine } from '../game/boy-pose.js';

const COLORS = {
  gray: { base: 0x8f9694, light: 0xc2c8c0, shade: 0x5c6464, outline: 0x394448 },
  'black-white': { base: 0x34373d, light: 0xe3ded1, shade: 0x555962, outline: 0x24282e },
  ginger: { base: 0xc97b36, light: 0xf4bc72, shade: 0x9e4e2c, outline: 0x70422d },
  tabby: { base: 0x9b896a, light: 0xd3b891, shade: 0x654c3c, outline: 0x493b34 },
  white: { base: 0xe7e2d4, light: 0xfaf4dc, shade: 0x9fa6a4, outline: 0x626e70 },
  calico: { base: 0xe6d9c2, light: 0xf6ead5, shade: 0xc08242, outline: 0x67584e },
};

const FRAME_TIME = 200;
const CELLAR_TABBY = { base: 0x776653, light: 0xac916e, shade: 0x4e3d34, outline: 0x382f2e };

function ellipse(g, x, y, rx, ry, color) {
  g.fillStyle(color);
  for (let row = -ry; row <= ry; row += 1) {
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)));
    g.fillRect(Math.round(x - half), Math.round(y + row), half * 2 + 1, 1);
  }
}

function body(g, x, y, rx, ry, c) {
  ellipse(g, x, y, rx, ry, c.outline);
  ellipse(g, x, y - 1, rx - 1, ry - 1, c.base);
  g.fillStyle(c.light).fillRect(Math.round(x - rx / 2), y - ry + 1, Math.max(2, rx), 1);
}

function tail(g, points, c) {
  for (let i = 1; i < points.length; i++) {
    pixelLine(g, points[i - 1], points[i], c.outline, 3);
    pixelLine(g, points[i - 1], points[i], c.base, 1);
  }
}

function head(g, x, y, c, closed, earFlick = false) {
  const leftY = y - 5 + Number(earFlick);
  g.fillStyle(c.outline).fillRect(x - 4, leftY, 1, 3).fillRect(x - 4, leftY + 1, 2, 3)
    .fillRect(x - 4, leftY + 2, 3, 2).fillRect(x + 4, y - 5, 1, 3).fillRect(x + 3, y - 4, 2, 3).fillRect(x + 2, y - 3, 3, 2);
  g.fillStyle(0xc89183).fillRect(x - 3, leftY + 2, 1, 1).fillRect(x + 3, y - 3, 1, 1);
  ellipse(g, x, y, 4, 3, c.outline);
  ellipse(g, x, y - 1, 3, 2, c.base);
  g.fillStyle(c.light).fillRect(x - 2, y + 1, 5, 1);
  g.fillStyle(closed ? c.outline : 0xc0d292).fillRect(x - 2, y - 1, closed ? 2 : 1, 1).fillRect(x + 1, y - 1, closed ? 2 : 1, 1);
  g.fillStyle(0x996e65).fillRect(x, y, 1, 1);
  g.fillStyle(c.shade).fillRect(x - 4, y + 1, 1, 1).fillRect(x + 4, y + 1, 1, 1);
}

function seated(g, c, frame, grooming, petting) {
  const twitch = [0, 0, 1, 2, 1, 0][frame];
  tail(g, [{ x: 3, y: -2 }, { x: 7, y: -1 }, { x: 9, y: -3 - twitch }, { x: 8, y: -4 - twitch }], c);
  body(g, 0, -5, 5, 5, c);
  g.fillStyle(c.light).fillRect(-2, -7, 4, 5);
  g.fillStyle(c.shade).fillRect(-3, -5, 1, 3).fillRect(2, -5, 1, 3);
  g.fillStyle(c.light).fillRect(-4, -2, 3, 2).fillRect(1, -2, 3, 2);
  if (grooming) {
    g.fillStyle(c.shade).fillRect(-4, -7, 2, 1).fillRect(2, -6, 2, 1).fillRect(-3, -4, 2, 1);
  }
  const lick = grooming && !petting && frame >= 2 && frame <= 4;
  head(g, lick ? -1 : 0, -10 + Number(lick), c, petting || frame === 4 || lick, frame === 5);
  if (grooming) g.fillStyle(c.shade).fillRect(-2, -12, 1, 2).fillRect(1, -12, 1, 2);
  if (lick) {
    pixelLine(g, { x: -2, y: -4 }, { x: -4, y: -8 }, c.base, 2);
    g.fillStyle(c.light).fillRect(-5, -8, 2, 2);
    g.fillStyle(0xdb8e87).fillRect(-2, -7, 2, 1);
  }
}

function prone(g, c, frame, petting) {
  const breath = Number(frame === 2 || frame === 3);
  tail(g, [{ x: 7, y: -2 }, { x: 11, y: -2 }, { x: 13, y: -2 - (frame % 3) }], c);
  body(g, 2, -4 - breath, 8, 4, c);
  g.fillStyle(c.light).fillRect(4, -6, 3, 2).fillRect(-2, -3, 4, 3).fillRect(-11, -2, 5, 2).fillRect(6, -2, 3, 2);
  head(g, -7, -4, c, true, frame === 5 || petting);
  g.fillStyle(c.light).fillRect(-9, -4, 2, 1).fillRect(-8, -3, 4, 1);
}

function curled(g, c, frame, petting) {
  const breath = Number(frame === 2 || frame === 3);
  body(g, 1, -5 - breath, 8, 5, c);
  head(g, -5, -4, c, true, petting || frame === 5);
  tail(g, [{ x: 7, y: -5 }, { x: 8, y: -3 }, { x: 5, y: -1 }, { x: 0, y: -1 }, { x: -3, y: -2 - Number(frame === 4) }], c);
  g.fillStyle(c.shade).fillRect(1, -8 - breath, 2, 1).fillRect(5, -6, 1, 2);
}

function bellyUp(g, c, frame, petting) {
  const breath = Number(frame === 2 || frame === 3);
  tail(g, [{ x: 7, y: -3 }, { x: 10, y: -1 }, { x: 12, y: -3 - Number(frame > 3) }], c);
  body(g, 1, -4 - breath, 8, 4, c);
  ellipse(g, 1, -4 - breath, 5, 3, 0xf3d4bc);
  for (const [i, x] of [-3, 0, 4, 7].entries()) {
    const y = -6 - Number((frame + i) % 5 === 0);
    pixelLine(g, { x, y: -3 }, { x: x + (i % 2 ? 1 : -1), y }, c.shade, 2);
    g.fillStyle(c.light).fillRect(x - 1, y - 1, 3, 2);
    g.fillStyle(0xdca79e).fillRect(x, y - 1, 1, 1);
  }
  head(g, -8, -3, c, true, petting || frame === 5);
}

function sideLying(g, c, frame, petting) {
  const breath = Number(frame === 2 || frame === 3);
  tail(g, [{ x: -8, y: -3 }, { x: -11, y: -2 }, { x: -13, y: -3 - frame % 2 }], c);
  body(g, -2, -4 - breath, 8, 4, c);
  ellipse(g, -5, -5 - breath, 3, 2, 0x514942);
  ellipse(g, 2, -4 - breath, 2, 2, 0xc08242);
  g.fillStyle(c.light).fillRect(5, -2, 7, 2).fillRect(-8, -2, 4, 2);
  head(g, 7, -4, c, petting || frame === 4, frame === 5);
  g.fillStyle(0xc08242).fillRect(8, -7, 2, 2);
  g.fillStyle(0x514942).fillRect(4, -6, 1, 2);
}

const POSES = { sit: (g, c, frame, petting) => seated(g, c, frame, false, petting),
  prone, curled, groom: (g, c, frame, petting) => seated(g, c, frame, true, petting), 'belly-up': bellyUp, side: sideLying };

export class YardCats {
  constructor(scene, location) {
    this.elapsed = 0;
    this.cats = (location.props ?? []).filter(({ kind }) => kind === 'cat').map((prop, index) => {
      const shadow = scene.add.ellipse(prop.x, prop.y - 1, prop.footprint[0] + 4, 4, 0x34382c, 0.25).setDepth(1);
      const graphics = scene.add.graphics().setPosition(prop.x, prop.y).setDepth(prop.y).setName(prop.id);
      const cat = { prop, graphics, shadow, index, frame: index, petting: false };
      this.draw(cat);
      return cat;
    });
  }

  draw(cat) {
    const coat = cat.prop.rescue ? CELLAR_TABBY : COLORS[cat.prop.coat];
    POSES[cat.prop.pose](cat.graphics.clear(), coat, cat.frame, cat.petting);
  }

  advance(delta) {
    this.elapsed += delta;
    for (const cat of this.cats) {
      const frame = (Math.floor(this.elapsed / FRAME_TIME) + cat.index) % 6;
      if (frame === cat.frame) continue;
      cat.frame = frame;
      this.draw(cat);
    }
  }

  setPetting(id, petting) {
    const cat = this.cats.find(({ prop }) => prop.id === id);
    cat.petting = petting;
    this.draw(cat);
  }

  remove(id) {
    const index = this.cats.findIndex(({ prop }) => prop.id === id);
    if (index === -1) return;
    const [cat] = this.cats.splice(index, 1);
    cat.graphics.destroy();
    cat.shadow.destroy();
  }

  snapshot() {
    return this.cats.map(({ prop, frame, petting }) => ({ id: prop.id, coat: prop.coat, pose: prop.pose, x: prop.x, y: prop.y, frame, petting }));
  }
}

function clearApproach(location, player, position, solids) {
  const distance = Math.hypot(position.x - player.x, position.y - player.y);
  const steps = Math.max(1, Math.ceil(distance / 2));
  for (let step = 1; step <= steps; step++) {
    const x = player.x + (position.x - player.x) * step / steps;
    const y = player.y + (position.y - player.y) * step / steps;
    if (x - 5 < 0 || x + 5 > location.size.width || y - 7 < 0 || y > location.size.height) return false;
    if (solids.some((s) => x + 5 > s.x && x - 5 < s.x + s.width && y > s.y && y - 7 < s.y + s.height)) return false;
  }
  return true;
}

export function findCatTarget(location, player) {
  let nearest;
  let best = 28;
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'cat' || Math.hypot(prop.x - player.x, prop.y - player.y) > 28) continue;
    const offset = prop.footprint[0] / 2 + 6;
    const stances = [
      { x: prop.x - offset, y: prop.y, facing: 'right' },
      { x: prop.x + offset, y: prop.y, facing: 'left' },
      { x: prop.x - offset, y: prop.y + 8, facing: 'right' },
      { x: prop.x + offset, y: prop.y + 8, facing: 'left' },
    ];
    const solids = activeSolids(location);
    for (const stance of stances) {
      const distance = Math.hypot(stance.x - player.x, stance.y - player.y);
      if (distance < best && clearApproach(location, player, stance, solids)) {
        nearest = { prop, stance, label: prop.rescue ? 'E · Забрать Барсика' : 'E · Погладить котика' };
        best = distance;
      }
    }
  }
  return nearest;
}
