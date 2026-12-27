export const PENALTY_SHOTS = 3;
export const PENALTY_TIME = {
  intro: 650, opponent: 750, flight: 640, returning: 610, result: 2000, outro: 580,
};

const ART_WIDTH = 187;
const ART_HEIGHT = 141;
const VISIBLE_LEFT = 5;
const VISIBLE_RIGHT = 176;
const AIM_DISTANCE = 60;
const MAX_ANGLE = Math.PI / 3;
const BALL_RADIUS = 4.5;
const lerp = (a, b, t) => a + (b - a) * t;

export function penaltyArena(cellar, viewportWidth) {
  const left = Math.round(cellar.x - ART_WIDTH / 2);
  const top = cellar.y - ART_HEIGHT;
  // Edges and numbers are sampled from the chalk grid on yard/cellar.png.
  const columns = [80, 93, 108, 122];
  const rows = [91, 104, 117, 132];
  const numbers = [[7, 8, 9], [6, 5, 4], [1, 2, 3]];
  const sectors = numbers.flatMap((row, y) => row.map((points, x) => ({
    points, left: left + columns[x], right: left + columns[x + 1], top: top + rows[y], bottom: top + rows[y + 1],
  })));
  const camera = {
    x: left + (VISIBLE_LEFT + VISIBLE_RIGHT) / 2, y: cellar.y - 22,
    zoomX: viewportWidth * 0.8 / (VISIBLE_RIGHT - VISIBLE_LEFT), zoomY: 0.88,
  };
  const ballY = cellar.y + 42;
  return {
    sectors, top: top + rows[0], bottom: top + rows.at(-1), ground: cellar.y - 1,
    start: { x: left + (columns[0] + columns.at(-1)) / 2, y: ballY, ground: ballY + 7 * camera.zoomX / camera.zoomY },
    camera, roof: top,
  };
}

function arcArea(x, radius) {
  return (x * Math.sqrt(radius ** 2 - x ** 2) + radius ** 2 * Math.asin(x / radius)) / 2;
}

// Signed area from the center of a disk to (x, y), used to clip it to a sector.
function diskArea(x, y, radius) {
  const width = Math.min(radius, Math.abs(x));
  const height = Math.min(radius, Math.abs(y));
  const flat = Math.min(width, Math.sqrt(radius ** 2 - height ** 2));
  return Math.sign(x) * Math.sign(y) * (height * flat + arcArea(width, radius) - arcArea(flat, radius));
}

export function penaltySector(sectors, x, y, verticalStretch = 1) {
  let hit = null;
  let best = 1e-8;
  for (const sector of sectors) {
    const { left, right, top, bottom, points } = sector;
    const near = (top - y) / verticalStretch;
    const far = (bottom - y) / verticalStretch;
    if (x + BALL_RADIUS <= left || x - BALL_RADIUS >= right || near >= BALL_RADIUS || far <= -BALL_RADIUS) continue;
    const area = diskArea(right - x, far, BALL_RADIUS) - diskArea(left - x, far, BALL_RADIUS)
      - diskArea(right - x, near, BALL_RADIUS) + diskArea(left - x, near, BALL_RADIUS);
    if (area > best + 1e-8 || (hit && Math.abs(area - best) <= 1e-8 && points < hit.points)) {
      hit = sector;
      best = area;
    }
  }
  return hit;
}

export const penaltyAim = (elapsed) => Math.sin(elapsed * Math.PI / 740);
export const penaltyPower = (elapsed) => 1 - Math.abs((elapsed % 1820) / 910 - 1);
export const penaltyAimX = (arena, aim) => arena.start.x + Math.tan(aim * MAX_ANGLE) * AIM_DISTANCE;

export function penaltyShot(arena, aim, power) {
  const x = penaltyAimX(arena, aim);
  const rise = (arena.bottom - arena.top + 25) * power;
  const overshoot = 105 * (Math.max(0, power - 0.82) / 0.18) ** 2;
  const y = arena.bottom + 13 - rise - overshoot;
  const verticalStretch = arena.camera.zoomX / arena.camera.zoomY;
  return { x, y, power, sector: penaltySector(arena.sectors, x, y, verticalStretch) };
}

export function createPenaltyMatch(arena) {
  return { arena, phase: 'intro', elapsed: 0, side: 'rival', aim: 0, score: { hero: 0, rival: 0 }, shots: [], shot: null };
}

function phase(match, next) {
  match.phase = next;
  match.elapsed = 0;
}

function shoot(match, aim, power) {
  match.shot = penaltyShot(match.arena, aim, power);
  phase(match, 'flight');
}

export function advancePenalty(match, delta, interact, random = Math.random) {
  const lastFrame = match.elapsed;
  match.elapsed += delta;
  switch (match.phase) {
    case 'intro':
      if (match.elapsed >= PENALTY_TIME.intro) phase(match, 'opponent');
      break;
    case 'opponent':
      if (match.elapsed >= PENALTY_TIME.opponent) shoot(match, (random() - 0.5) * 1.05, 0.24 + random() * 0.64);
      break;
    case 'aim':
      if (interact) {
        match.aim = penaltyAim(lastFrame);
        phase(match, 'power');
      }
      break;
    case 'power':
      if (interact) shoot(match, match.aim, penaltyPower(lastFrame));
      break;
    case 'flight':
      if (match.elapsed >= PENALTY_TIME.flight) {
        const points = match.shot.sector?.points ?? 0;
        match.score[match.side] += points;
        match.shots.push({ side: match.side, points });
        phase(match, 'returning');
      }
      break;
    case 'returning':
      if (match.elapsed >= PENALTY_TIME.returning) {
        match.shot = null;
        if (match.shots.length === 2 * PENALTY_SHOTS) phase(match, 'result');
        else {
          match.side = match.side === 'rival' ? 'hero' : 'rival';
          phase(match, match.side === 'hero' ? 'aim' : 'opponent');
        }
      }
      break;
    case 'result':
      if (match.elapsed >= PENALTY_TIME.result) phase(match, 'outro');
      break;
    case 'outro':
      return match.elapsed >= PENALTY_TIME.outro;
  }
  return false;
}

export function penaltyBallFrame(match) {
  const { arena, shot } = match;
  if (!shot) return { ...arena.start, scale: 1 };
  const t = match.elapsed / PENALTY_TIME[match.phase];
  const returning = match.phase === 'returning';
  const progress = returning ? 1 - t : 1 - (1 - t) ** 1.4;
  return {
    x: lerp(arena.start.x, shot.x, progress),
    y: lerp(arena.start.y, shot.y, progress) - Math.sin(progress * Math.PI) * (returning ? 5 : 9 + shot.power * 7),
    ground: lerp(arena.start.ground, arena.ground, progress),
    scale: lerp(1, BALL_RADIUS / 7, progress),
  };
}
