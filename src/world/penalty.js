import { CELLAR_ART, cellarLockBox } from './cellar.js';

export const PENALTY_SHOTS = 3;
export const PENALTY_TIME = {
  intro: 650, opponent: 750, flight: 640, returning: 610, result: 2000, outro: 580,
};

const VISIBLE_LEFT = 5;
const VISIBLE_RIGHT = 176;
const MAX_SHOT_OFFSET = 104;
const FRAME_HEIGHT = 92;
const BALL_GOAL_GAP = 22;
const BALL_RADIUS = 2.1;
const START_SCALE = 0.34;
const CONTROL_SPEED = 0.9;
const AIM_QUARTER_CYCLE = 370 / (CONTROL_SPEED * 0.85);
const OVERFLIGHT = { flight: 1120, returning: 900 };
const lerp = (a, b, t) => a + (b - a) * t;

export function penaltyArena(cellar, viewport) {
  const left = Math.round(cellar.x - CELLAR_ART.width / 2);
  const top = cellar.y - CELLAR_ART.height;
  // Edges and numbers are sampled from the chalk grid on yard/cellar.png.
  const columns = [80, 93, 108, 122];
  const rows = [91, 104, 117, 132];
  const numbers = [[7, 8, 9], [6, 5, 4], [1, 2, 3]];
  const sectors = numbers.flatMap((row, y) => row.map((points, x) => ({
    points, left: left + columns[x], right: left + columns[x + 1], top: top + rows[y], bottom: top + rows[y + 1],
  })));
  const lock = cellarLockBox(cellar);
  const goalTop = top + rows[0];
  const goalBottom = top + rows.at(-1);
  // The goal occupies about 45% of the height in goal.png. The ball is just inside the lower edge.
  const goalCenter = left + (columns[0] + columns.at(-1)) / 2;
  const camera = { x: goalCenter, y: (goalTop + goalBottom) / 2, zoom: viewport.height / FRAME_HEIGHT };
  const ballY = goalBottom + BALL_GOAL_GAP;
  return {
    sectors, lock, top: goalTop, bottom: goalBottom, ground: goalBottom + 3,
    aimReach: Math.min(MAX_SHOT_OFFSET, viewport.width / (2 * camera.zoom) - 3),
    start: { x: goalCenter, y: ballY, ground: ballY + 2.3 },
    camera, roof: top, west: left + VISIBLE_LEFT, east: left + VISIBLE_RIGHT,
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

function contactArea({ left, right, top, bottom }, x, y) {
  const r = BALL_RADIUS;
  if (x + r <= left || x - r >= right || y + r <= top || y - r >= bottom) return 0;
  return diskArea(right - x, bottom - y, r) - diskArea(left - x, bottom - y, r)
    - diskArea(right - x, top - y, r) + diskArea(left - x, top - y, r);
}

export function penaltySector(sectors, x, y) {
  let hit = null;
  let best = 1e-8;
  for (const sector of sectors) {
    const area = contactArea(sector, x, y);
    if (area > best + 1e-8 || (hit && Math.abs(area - best) <= 1e-8 && sector.points < hit.points)) {
      hit = sector;
      best = area;
    }
  }
  return hit;
}

export const penaltyAim = (elapsed) => 1 - Math.abs((1 + elapsed / AIM_QUARTER_CYCLE) % 4 - 2);
export const penaltyPower = (elapsed) => 1 - Math.abs((elapsed * CONTROL_SPEED % 1820) / 910 - 1);
export const penaltyAimX = (arena, aim) => arena.start.x + aim * arena.aimReach;

export function penaltyShot(arena, aim, power, lockIntact = true) {
  // Extreme angles can pass the cellar even when the guide has to stay in frame.
  const outside = Math.max(0, (Math.abs(aim) - 0.85) / 0.15);
  const x = penaltyAimX(arena, aim) + Math.sign(aim) * outside * (MAX_SHOT_OFFSET - arena.aimReach);
  const rise = (arena.bottom - arena.top + 25) * power;
  const overshoot = 105 * (Math.max(0, power - 0.82) / 0.18) ** 2;
  const y = arena.bottom + 13 - rise - overshoot;
  return { x, y, power, sector: penaltySector(arena.sectors, x, y),
    overflight: y < arena.roof + 22, hitLock: lockIntact && contactArea(arena.lock, x, y) > 1e-8 };
}

export function createPenaltyMatch(arena, lockIntact = true) {
  return { arena, phase: 'intro', elapsed: 0, side: 'rival', aim: 0, score: { hero: 0, rival: 0 }, shots: [], shot: null, lockIntact };
}

function phase(match, next) {
  match.phase = next;
  match.elapsed = 0;
}

function shoot(match, aim, power) {
  match.shot = penaltyShot(match.arena, aim, power, match.lockIntact);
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
      if (match.elapsed >= penaltyPhaseDuration(match)) {
        const points = match.shot.sector?.points ?? 0;
        match.score[match.side] += points;
        const { hitLock, overflight } = match.shot;
        if (hitLock) match.lockIntact = false;
        match.shots.push({ side: match.side, points, hitLock, overflight });
        phase(match, 'returning');
      }
      break;
    case 'returning':
      if (match.elapsed >= penaltyPhaseDuration(match)) {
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

export function penaltyPhaseDuration(match) {
  return (match.shot?.overflight ? OVERFLIGHT[match.phase] : undefined) ?? PENALTY_TIME[match.phase];
}

export function penaltyBallFrame(match) {
  const { arena, shot } = match;
  if (!shot) return { ...arena.start, scale: START_SCALE, alpha: 1 };
  const t = match.elapsed / penaltyPhaseDuration(match);
  const returning = match.phase === 'returning';
  const progress = returning ? 1 - t : 1 - (1 - t) ** 1.4;
  return {
    x: lerp(arena.start.x, shot.x, progress),
    y: lerp(arena.start.y, shot.y, progress) - Math.sin(progress * Math.PI) * (returning ? 2 : 3 + shot.power * 5),
    ground: lerp(arena.start.ground, arena.ground, progress),
    scale: lerp(START_SCALE, shot.overflight ? 0.14 : BALL_RADIUS / 7, progress),
    alpha: shot.overflight ? Math.min(1, 5 * (1 - progress)) : 1,
  };
}
