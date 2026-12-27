import couplings from './item-couplings.json' with { type: 'json' };
import { INTERACTION_DISTANCE } from '../world/locations.js';

function distanceToProp(player, prop) {
  const [width, height] = prop.footprint ?? [0, 0];
  const dx = Math.max(0, Math.abs(player.x - prop.x) - width / 2);
  const dy = Math.max(0, prop.y - height - player.y, player.y - prop.y);
  return Math.hypot(dx, dy);
}

export function findItemCoupling(item, player, location) {
  let closest;
  let distance = INTERACTION_DISTANCE;
  for (const pair of couplings) {
    if (pair.item !== item.id) continue;
    for (const prop of location.props ?? []) {
      if (prop.id !== pair.target && prop.kind !== pair.target) continue;
      const nextDistance = distanceToProp(player, prop);
      if (nextDistance <= distance) {
        closest = { result: pair.result, target: prop };
        distance = nextDistance;
      }
    }
  }
  return closest;
}

// JSON results can reference a script in this registry instead of a phrase.
const scripts = {
  'eat-sandwich': ({ inventory, item, scene, showMessage }) => {
    scene.beginEating(() => {
      if (inventory.remove(item.id)) showMessage('Бутерброд съеден');
    });
  },
  'beat-rug': ({ scene, target }) => scene.beginRugBeating(target),
};

export function resolveItemAction(item, scene, inventory, showMessage, say = showMessage) {
  if (item.equipable === 1) return null;
  const pair = item.coupling === 1
    ? findItemCoupling(item, scene.player, scene.location)
    : { result: { script: item.script } };
  if (!pair) return null;
  const { result, target } = pair;
  if (result.script === 'eat-sandwich' && !scene.canBeginEating()) return null;
  if (result.script === 'beat-rug' && !scene.canBeatRug(target)) return null;
  if (typeof result.phrase === 'string') return () => say(result.phrase);
  const run = Object.hasOwn(scripts, result.script) ? scripts[result.script] : null;
  return run ? () => run({ inventory, item, scene, target, showMessage }) : null;
}
