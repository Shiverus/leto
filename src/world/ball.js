import { activeSolids, getBallPosition } from './locations.js';
import { facingDistance, FACING_VECTORS } from './interaction.js';

const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const KICK_REACH = 17;
const KICK_DISTANCE = 42;
export const BALL_FLIGHT_DURATION = 380;

export function findBallKick(location, player, direction, movingBalls = new Map()) {
  const solids = activeSolids(location);
  let nearest;
  let bestDistance = Infinity;
  for (const prop of location.props ?? []) {
    if (prop.kind !== 'ball' || movingBalls.has(prop.id)) continue;
    const rect = solids.find(({ id }) => id === prop.id);
    if (!rect) continue;
    for (const launchDirection of [direction, OPPOSITE[direction]]) {
      const distance = facingDistance(player, launchDirection, rect);
      if (distance > KICK_REACH || distance >= bestDistance) continue;
      if (solids.some((solid) => solid.id !== prop.id
        && facingDistance(player, launchDirection, solid) <= distance)) continue;
      nearest = { prop, launchDirection, heel: launchDirection !== direction };
      bestDistance = distance;
    }
  }
  return nearest;
}

function ballFits(prop, position, area, solids) {
  const [width, height] = prop.footprint;
  const left = position.x - width / 2;
  const top = position.y - height;
  if (left < area.x || left + width > area.x + area.width
    || top < area.y || position.y > area.y + area.height) return false;
  return !solids.some((rect) => left < rect.x + rect.width && left + width > rect.x
    && top < rect.y + rect.height && position.y > rect.y);
}

export function planBallFlight(location, prop, launchDirection) {
  const start = getBallPosition(prop);
  const vector = FACING_VECTORS[launchDirection];
  const area = location.ballArea ?? { x: 0, y: 0, ...location.size };
  const solids = activeSolids(location).filter(({ id }) => id !== prop.id);
  let end = { ...start };
  for (let step = 1; step <= KICK_DISTANCE; step += 1) {
    const next = { x: start.x + vector.x * step, y: start.y + vector.y * step };
    if (!ballFits(prop, next, area, solids)) break;
    end = next;
  }
  return { start, end, elapsed: 0 };
}

export function ballFlightFrame(flight, delta) {
  flight.elapsed = Math.min(BALL_FLIGHT_DURATION, flight.elapsed + delta);
  const t = flight.elapsed / BALL_FLIGHT_DURATION;
  const progress = 1 - (1 - t) ** 2;
  return {
    x: flight.start.x + (flight.end.x - flight.start.x) * progress,
    y: flight.start.y + (flight.end.y - flight.start.y) * progress,
    lift: Math.sin(Math.PI * t) * 10,
    done: t === 1,
  };
}
