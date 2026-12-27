import { drawYard, preloadYard } from './draw-yard.js';
import { drawStairwell } from './draw-stairwell.js';

export function preloadLocation(scene, location) {
  if (location.key === 'yard') preloadYard(scene);
}

export function drawLocation(scene, location) {
  if (location.key === 'yard') return drawYard(scene, location);
  return { cuttableSprites: new Map(), treeSprites: new Map(), balls: new Map(), pigeons: [], loft: null,
    ...drawStairwell(scene, location) };
}
