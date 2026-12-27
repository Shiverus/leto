import { drawYard, preloadYard } from './draw-yard.js';
import { drawStairwell } from './draw-stairwell.js';
import { drawCellar } from './draw-cellar.js';

export function preloadLocation(scene, location) {
  if (location.key === 'yard') preloadYard(scene);
}

export function drawLocation(scene, location) {
  if (location.key === 'yard') return drawYard(scene, location);
  const objects = { cuttableSprites: new Map(), treeSprites: new Map(), balls: new Map(), pigeons: [], loft: null };
  if (location.stairwell) return { ...objects, ...drawStairwell(scene, location) };
  drawCellar(scene, location);
  return objects;
}
