import { activeSolids, getPigeonPosition, setPigeonPosition } from './locations.js';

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

// Select a clear straight route, sampling the entire footprint along it.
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

export class PigeonFlock {
  constructor(location, pigeons, loft, zones) {
    this.location = location;
    this.loft = loft;
    this.zones = zones;
    this.elapsed = 0;
    this.loftFrame = 0;
    this.birds = pigeons.map((bird, index) => ({
      ...bird, index, position: getPigeonPosition(bird.prop), target: null, flight: null,
      wait: 200 + 420 * index, cooldown: 0, phase: 0,
    }));
  }

  advance(player, delta) {
    if (!this.loft) return;
    this.elapsed += delta;
    this.loftFrame = Math.floor(this.elapsed / 240) % 6;
    this.loft.setTexture(this.loftFrame ? `yard-loft-${this.loftFrame}` : 'yard-loft');
    const nearLoft = Math.hypot(player.x - 914, player.y - 1032) < 61;
    for (const bird of this.birds) {
      bird.cooldown = Math.max(0, bird.cooldown - delta);
      bird.wait -= delta;
      bird.phase += delta;
      const { position, prop, index } = bird;
      const nearBird = Math.hypot(player.x - position.x, player.y - position.y) < 29;
      const nearHome = Math.hypot(position.x - prop.x, position.y - prop.y) < 45;
      if (!bird.flight && bird.cooldown === 0 && ((nearLoft && nearHome) || nearBird)) {
        const away = Math.atan2(position.y - player.y, position.x - player.x);
        const end = chooseRoute(this.location, bird, player, away + (index - 1) * 0.65, 65 + index * 9);
        if (end) {
          bird.flight = { elapsed: 0, duration: Math.hypot(end.x - position.x, end.y - position.y) / 95 * 1000 };
          bird.target = end;
        }
        bird.cooldown = 3500;
      }
      if (!bird.target && bird.wait <= 0 && !nearBird && !nearLoft) {
        const homeDistance = Math.hypot(position.x - prop.x, position.y - prop.y);
        const angle = homeDistance > 16 ? Math.atan2(prop.y - position.y, prop.x - position.x)
          : this.elapsed / 600 + index * 2.1;
        bird.target = chooseRoute(this.location, bird, player, angle, 12);
        bird.wait = 700 + index * 270;
      }
      let lift = 0;
      let frame = 0;
      if (bird.target) {
        const dx = bird.target.x - position.x;
        const dy = bird.target.y - position.y;
        const remaining = Math.hypot(dx, dy);
        const step = Math.min(remaining, delta / 1000 * (bird.flight ? 95 : 11));
        const next = remaining ? { x: position.x + dx / remaining * step, y: position.y + dy / remaining * step } : position;
        const clear = fits(this.location, prop, next, player, activeSolids(this.location));
        if (clear) {
          bird.position = next;
          setPigeonPosition(prop.id, next);
          const zone = this.zones.get(prop.id);
          zone.setPosition(next.x, next.y - prop.footprint[1] / 2);
          zone.body.updateFromGameObject();
          if (Math.abs(dx) > 0.1) bird.sprite.setFlipX(dx > 0);
        }
        if (bird.flight) {
          bird.flight.elapsed += delta;
          lift = Math.sin(Math.PI * Math.min(1, bird.flight.elapsed / bird.flight.duration)) * 19;
          frame = 3 + Math.floor(bird.phase / 90) % 2;
        } else {
          frame = 1 + Math.floor(bird.phase / 180) % 2;
        }
        if (!clear || remaining <= step) {
          bird.target = null;
          bird.flight = null;
          bird.wait = 850;
          lift = 0;
          frame = 0;
        }
      }
      const { x, y } = bird.position;
      bird.sprite.setTexture(frame ? `yard-pigeon-${frame}` : 'yard-pigeon')
        .setPosition(Math.round(x), Math.round(y - lift)).setDepth(y + lift * 2);
      bird.shadow.setPosition(x, y - 1);
    }
  }

  snapshot() {
    return this.birds.map(({ prop, position, flight }) => ({ id: prop.id, ...position, flying: Boolean(flight) }));
  }
}
