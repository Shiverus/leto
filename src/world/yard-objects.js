import { isNettleCut } from './nettle-cutting.js';

const caches = {
  loft: { item: 'coin', label: 'Осмотреть под голубятней', message: 'Под голубятней спрятан рубль.', offset: 0 },
  'power-shed': { item: 'wire', label: 'Осмотреть дверь щитовой', message: 'В нише двери нашлась проволока.', offset: -20 },
};

const manholeUses = {
  stick: 'Постучал палкой. Звук гулкий.',
  shovel: 'Лопатка гнётся. Крышка тяжёлая.',
  spade: 'Крышка сдвинулась и снова легла на место.',
  coin: 'Монета звонко стукнула о крышку.',
  wire: 'Проволока цепляется, но крышка слишком тяжёлая.',
};

export function yardManholes(location) {
  return (location.asphaltDetails?.manholes ?? []).map(([x, y], index) => ({ id: `manhole-${index + 1}`, x, y }));
}

export function findYardObject(location, player, looted) {
  let nearest;
  let best = Infinity;
  const offer = (target, x, y, reach) => {
    const distance = Math.hypot(player.x - x, player.y - y);
    if (distance > reach || distance >= best) return;
    nearest = target;
    best = distance;
  };
  for (const prop of location.props ?? []) {
    const cache = caches[prop.kind];
    if (cache && (!prop.cacheGuard || isNettleCut(prop.cacheGuard)) && !looted.has(prop.id) && player.y >= prop.y) {
      offer({ kind: 'cache', prop, ...cache }, prop.x + cache.offset, prop.y + 12, 21);
    } else if (prop.kind === 'bin') {
      offer({ kind: 'bin', prop, label: 'Осмотреть урну' }, prop.x, prop.y, 22);
    } else if (prop.kind === 'football-boy') {
      offer({ kind: 'penalty', prop, label: 'Поговорить с футболистом' }, prop.x, prop.y - 3, 22);
    } else if (prop.kind === 'chess') {
      if (player.y >= prop.y) {
        offer({ kind: 'chess', prop, label: 'Сыграть в шахматы' }, prop.x, prop.y + 9, 31);
      } else if (Math.abs(player.x - prop.x) >= 31) {
        const side = Math.sign(player.x - prop.x);
        offer({ kind: 'chess-talk', prop, side, label: 'Поговорить' }, prop.x + side * 45, prop.y - 32, 21);
      }
    } else if (prop.texture.startsWith('bench-')) {
      const side = prop.texture === 'bench-left' ? 1 : prop.texture === 'bench-right' ? -1 : 0;
      const seat = { x: prop.x + side * 3, y: prop.y - (side ? 21 : 9) };
      offer({ kind: 'bench', prop, seat, side, label: 'Присесть' }, seat.x + side * 16, seat.y + (side ? 5 : 14), 23);
    }
  }
  for (const prop of yardManholes(location)) {
    offer({ kind: 'manhole', prop, label: 'Осмотреть люк' }, prop.x, prop.y, 20);
  }
  return nearest;
}

export function objectItemUse(target, item) {
  if (target?.kind === 'bin') return { label: 'E · Выбросить в урну', discard: true };
  if (target?.kind === 'manhole' && Object.hasOwn(manholeUses, item.id)) {
    return { label: 'E · Применить к люку', message: manholeUses[item.id], movement: item.id === 'spade' ? 3 : 0.7 };
  }
  return null;
}
