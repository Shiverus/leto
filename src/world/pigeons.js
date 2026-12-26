import { activeSolids, getPigeonPosition, setPigeonAirborne, setPigeonPosition } from './locations.js';

function overlaps(rect, other) {
  return rect.x < other.x + other.width && rect.x + rect.width > other.x
    && rect.y < other.y + other.height && rect.y + rect.height > other.y;
}

function fits(location, prop, position, player, solids) {
  const [width, height] = prop.footprint;
  const rect = { x: position.x - width / 2, y: position.y - height, width, height };
  return rect.x >= 0 && rect.x + width <= location.size.width
    && rect.y >= 0 && position.y <= location.size.height
    && !solids.some((solid) => solid.id !== prop.id && overlaps(rect, solid))
    && !overlaps(rect, { x: player.x - 5, y: player.y - 7, width: 10, height: 7 });
}

// Select a clear ground route, sampling the entire footprint along it.
export function pigeonRoute(location, prop, start, angle, distance, player) {
  const solids = activeSolids(location);
  let end = start;
  for (let length = 1; length <= distance; length += 1) {
    const next = { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length };
    if (!fits(location, prop, next, player, solids)) break;
    end = next;
  }
  return end;
}

function chooseRoute(location, bird, player, angle, distance) {
  const { prop, position } = bird;
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2, Math.PI]) {
    const end = pigeonRoute(location, prop, position, angle + turn, distance, player);
    if (Math.hypot(end.x - position.x, end.y - position.y) >= distance * 0.35) return end;
  }
  return null;
}

// Birds climb above the tree crowns and the western fence before travelling
// horizontally. Landing takes place in clear ground pockets at either end.
const FLIGHT_ALTITUDE = 165;
const TAKEOFF = 650;
const LANDING = 650;
const FLIGHT_SPEED = 260;

export function loftInView(loft, camera) {
  const { rotation = 0, zoom = 1 } = camera;
  const viewX = camera.width / (2 * zoom);
  const viewY = camera.height / (2 * zoom);
  const loftX = loft.displayWidth / 2;
  const loftY = loft.displayHeight / 2;
  const dx = loft.x + loftX - (camera.scrollX + camera.width / 2);
  const dy = loft.y + loftY - (camera.scrollY + camera.height / 2);
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  const skew = Math.abs(sine);
  // Test both rectangles' axes so a loft still visible in a rolled corner counts.
  return Math.abs(dx) < loftX + viewX * cosine + viewY * skew
    && Math.abs(dy) < loftY + viewY * cosine + viewX * skew
    && Math.abs(dx * cosine - dy * sine) < viewX + loftX * cosine + loftY * skew
    && Math.abs(dx * sine + dy * cosine) < viewY + loftY * cosine + loftX * skew;
}

export function planPigeonFlight(start, end, index) {
  const offset = (index - 1) * 85;
  return {
    start: { ...start }, end: { ...end },
    control: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + offset },
    altitude: FLIGHT_ALTITUDE + index * 12,
    duration: Math.hypot(end.x - start.x, end.y - start.y) / FLIGHT_SPEED * 1000,
    elapsed: 0,
  };
}

export function pigeonFlightFrame(flight, delta) {
  flight.elapsed = Math.min(TAKEOFF + flight.duration + LANDING, flight.elapsed + delta);
  const travel = Math.max(0, Math.min(1, (flight.elapsed - TAKEOFF) / flight.duration));
  const t = travel;
  const u = 1 - t;
  const x = u * u * flight.start.x + 2 * u * t * flight.control.x + t * t * flight.end.x;
  const y = u * u * flight.start.y + 2 * u * t * flight.control.y + t * t * flight.end.y;
  const altitude = flight.altitude * Math.min(1, flight.elapsed / TAKEOFF,
    (TAKEOFF + flight.duration + LANDING - flight.elapsed) / LANDING);
  return { x, y, altitude, done: flight.elapsed >= TAKEOFF + flight.duration + LANDING };
}

export class PigeonFlock {
  constructor(location, pigeons, loft, zones) {
    this.location = location;
    this.loft = loft;
    this.zones = zones;
    this.elapsed = 0;
    this.loftFrame = 0;
    this.away = false;
    this.birds = pigeons.map((bird, index) => ({
      ...bird, index, position: getPigeonPosition(bird.prop), target: null, flight: null,
      wait: 200 + 420 * index, phase: 0, atRefuge: false, altitude: 0,
    }));
  }

  moveBird(bird, position) {
    const dx = position.x - bird.position.x;
    bird.position = { x: position.x, y: position.y };
    setPigeonPosition(bird.prop.id, position);
    const zone = this.zones.get(bird.prop.id);
    zone.setPosition(position.x, position.y - bird.prop.footprint[1] / 2);
    zone.body.updateFromGameObject();
    if (Math.abs(dx) > 0.1) bird.sprite.setFlipX(dx > 0);
  }

  startFlight(bird) {
    const destination = this.away ? bird.prop.refuge : { x: bird.prop.x, y: bird.prop.y };
    bird.flight = { ...planPigeonFlight(bird.position, destination, bird.index), toRefuge: this.away };
    bird.target = null;
    setPigeonAirborne(bird.prop.id, true);
    this.zones.get(bird.prop.id).body.enable = false;
  }

  fly(bird, player, delta) {
    const flight = bird.flight;
    const next = pigeonFlightFrame(flight, delta);
    this.moveBird(bird, next);
    bird.altitude = next.altitude;
    if (!next.done) return;
    // A player or another bird may have moved onto the landing point.
    // Hover above it until the complete footprint is clear.
    if (!fits(this.location, bird.prop, next, player, activeSolids(this.location))) {
      flight.elapsed -= Math.min(delta, LANDING / 2);
      bird.altitude = 10;
      return;
    }
    bird.atRefuge = flight.toRefuge;
    bird.flight = null;
    bird.wait = 850;
    setPigeonAirborne(bird.prop.id, false);
    this.zones.get(bird.prop.id).body.enable = true;
  }

  walk(bird, player, delta, nearLoft) {
    if (bird.atRefuge) return 0;
    bird.wait -= delta;
    const { prop, position, index } = bird;
    if (!bird.target && bird.wait <= 0 && !nearLoft) {
      const homeDistance = Math.hypot(position.x - prop.x, position.y - prop.y);
      const angle = homeDistance > 16 ? Math.atan2(prop.y - position.y, prop.x - position.x)
        : this.elapsed / 600 + index * 2.1;
      bird.target = chooseRoute(this.location, bird, player, angle, 12);
      bird.wait = 700 + index * 270;
    }
    if (!bird.target) return 0;
    const dx = bird.target.x - position.x;
    const dy = bird.target.y - position.y;
    const remaining = Math.hypot(dx, dy);
    const step = Math.min(remaining, delta / 1000 * 11);
    const next = remaining ? { x: position.x + dx / remaining * step, y: position.y + dy / remaining * step } : position;
    const clear = fits(this.location, prop, next, player, activeSolids(this.location));
    if (clear) this.moveBird(bird, next);
    if (!clear || remaining <= step) {
      bird.target = null;
      bird.wait = 850;
      return 0;
    }
    return 1 + Math.floor(bird.phase / 180) % 2;
  }

  advance(player, delta, camera) {
    if (!this.loft) return;
    this.elapsed += delta;
    this.loftFrame = Math.floor(this.elapsed / 240) % 6;
    this.loft.setTexture(this.loftFrame ? `yard-loft-${this.loftFrame}` : 'yard-loft');
    const nearLoft = Math.hypot(player.x - 914, player.y - 1032) < 61;
    const nearBird = this.birds.some(({ position, atRefuge, flight }) => !atRefuge && !flight
      && Math.hypot(player.x - position.x, player.y - position.y) < 29);
    if (nearLoft || nearBird) this.away = true;
    else if (!loftInView(this.loft, camera)) this.away = false;

    for (const bird of this.birds) {
      bird.phase += delta;
      if (!bird.flight && bird.atRefuge !== this.away) this.startFlight(bird);
      let frame = 0;
      if (bird.flight) {
        this.fly(bird, player, delta);
        frame = bird.flight ? 3 + Math.floor(bird.phase / 90) % 2 : 0;
      } else {
        frame = this.walk(bird, player, delta, nearLoft);
      }
      const { x, y } = bird.position;
      const lift = bird.altitude;
      // High-altitude flight passes over the scenery, with no ground collider.
      const depth = lift >= 100 ? this.location.size.height + 0.5 : y + lift * 2;
      bird.sprite.setTexture(frame ? `yard-pigeon-${frame}` : 'yard-pigeon')
        .setPosition(Math.round(x), Math.round(y - lift)).setDepth(depth);
      bird.shadow.setPosition(x, y - 1).setAlpha(Math.max(0, 0.25 * (1 - lift / 120)));
    }
  }

  snapshot() {
    return this.birds.map(({ prop, position, flight, altitude, atRefuge }) => ({
      id: prop.id, ...position, flying: Boolean(flight), altitude, atRefuge,
    }));
  }
}
