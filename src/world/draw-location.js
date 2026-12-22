import { drawYard, preloadYard } from './draw-yard.js';

function block(graphics, color, x, y, width, height, alpha = 1) {
  graphics.fillStyle(color, alpha).fillRect(x, y, width, height);
}


function drawStairwell(graphics) {
  block(graphics, 0x343b34, 0, 0, 384, 216);
  block(graphics, 0x5d7366, 105, 35, 174, 42);
  block(graphics, 0xabb19a, 105, 35, 174, 22);
  block(graphics, 0x48594e, 105, 75, 174, 4);
  block(graphics, 0x8f8c79, 105, 79, 174, 119);
  block(graphics, 0xa29b82, 116, 79, 152, 115);
  for (let y = 89; y < 187; y += 10) {
    block(graphics, 0x817d6e, 111, y, 161, 1);
    for (let x = 117 + (y % 3) * 4; x < 267; x += 17) {
      block(graphics, 0x8e8975, x, y, 1, 10);
    }
  }
  block(graphics, 0x6e7965, 116, 44, 52, 25);
  for (let i = 0; i < 4; i += 1) {
    const x = 119 + i * 12;
    block(graphics, 0x506b5e, x, 46, 10, 21);
    block(graphics, 0x3e5149, x + 2, 50, 6, 1);
  }
  block(graphics, 0xd3c894, 181, 38, 22, 7);
  block(graphics, 0xf5db99, 184, 40, 16, 3);
  graphics.fillStyle(0xf1d796, 0.13).fillEllipse(192, 105, 86, 49);
  block(graphics, 0x59594b, 217, 75, 51, 47);
  for (let i = 0; i < 7; i += 1) {
    block(graphics, 0x989882, 219 + i, 76 + i * 6, 47 - i, 4);
  }
  block(graphics, 0x494f41, 222, 77, 2, 43);
  block(graphics, 0x69705c, 225, 82, 2, 39);
  block(graphics, 0x585c4e, 105, 187, 64, 29);
  block(graphics, 0x585c4e, 213, 187, 66, 29);
  block(graphics, 0x737967, 105, 187, 64, 3);
  block(graphics, 0x737967, 213, 187, 66, 3);
  block(graphics, 0xd0ac6a, 171, 190, 40, 7);
  block(graphics, 0x6f624b, 169, 198, 44, 4);
}

export function preloadLocation(scene, location) {
  if (location.key === 'yard') preloadYard(scene);
}

export function drawLocation(scene, location) {
  if (location.key === 'yard') {
    return drawYard(scene, location);
  } else {
    drawStairwell(scene.add.graphics().setDepth(0));
    return { cuttableSprites: new Map(), treeSprites: new Map(), balls: new Map(), pigeons: [], loft: null };
  }
}
