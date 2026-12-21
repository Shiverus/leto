const YARD = {
  grass: 0x687549, darkGrass: 0x5e6c42, edge: 0x4e5e3a, blade: 0x849057,
  asphalt: 0x92877a, asphaltEdge: 0x6b6559, paving: 0xab9b7c,
  wall: 0xb8a990, roof: 0x6b6259, shadow: 0x5b5c44,
  outline: 0x393b32, window: 0x83938d, glass: 0xb0b3a1,
};

function block(graphics, color, x, y, width, height, alpha = 1) {
  graphics.fillStyle(color, alpha).fillRect(x, y, width, height);
}

function shadow(graphics, x, y, width, height) {
  graphics.fillStyle(0x2d3729, 0.19).fillEllipse(x, y, width, height);
}

function drawHouse(graphics, house) {
  const { x, y, width, height } = house;
  block(graphics, YARD.shadow, x + 9, y + 12, width, height + 6);
  block(graphics, YARD.outline, x, y, width, height);
  block(graphics, YARD.wall, x + 2, y + 31, width - 4, height - 32);
  block(graphics, 0x9b8d76, x + 2, y + 89, width - 4, 19);
  block(graphics, YARD.roof, x + 1, y + 1, width - 2, 34);
  block(graphics, 0x9b8c7c, x + 1, y + 1, width - 2, 4);
  block(graphics, 0x514d44, x + 2, y + 31, width - 4, 4);
  for (let dx = 17; dx < width - 22; dx += 38) {
    const windowX = x + dx;
    block(graphics, YARD.outline, windowX, y + 50, 24, 22);
    block(graphics, YARD.window, windowX + 2, y + 52, 20, 17);
    block(graphics, dx % 3 ? YARD.glass : 0xe3bd70, windowX + 3, y + 53, 7, 14);
    block(graphics, 0xdbc9a6, windowX + 11, y + 51, 2, 19);
    block(graphics, 0x9b8b72, windowX - 1, y + 72, 26, 2);
  }
}

function drawEntrance(graphics, x, y) {
  block(graphics, 0xb6a28a, x - 17, y - 46, 34, 20);
  block(graphics, 0x777167, x - 21, y - 22, 42, 20);
  block(graphics, 0x453e34, x - 13, y - 18, 26, 17);
  block(graphics, 0x65715a, x - 10, y - 16, 20, 15);
  block(graphics, 0x4b5747, x - 8, y - 14, 7, 12);
  block(graphics, 0xe4b974, x + 5, y - 8, 2, 2);
  block(graphics, 0x88857a, x - 19, y - 1, 38, 4);
  block(graphics, 0xb2a48d, x - 21, y + 3, 42, 4);
  block(graphics, 0x544e41, x - 24, y - 24, 48, 4);
}

function drawBench(graphics, { x, y, width, height }) {
  shadow(graphics, x + width / 2 + 3, y + height, width + 9, 10);
  block(graphics, 0x423c34, x + 2, y + 6, 4, 10);
  block(graphics, 0x423c34, x + width - 6, y + 6, 4, 10);
  block(graphics, 0x674136, x, y, width, 10);
  block(graphics, 0xb67957, x, y + 1, width, 2);
  block(graphics, 0x9b6349, x, y + 5, width, 3);
}

function drawTree(graphics, { x, y, width, height }, lighter) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  shadow(graphics, cx + 12, cy + 4, 65, 32);
  block(graphics, 0x5e4832, cx - 3, cy - 17, 7, 23);
  graphics.fillStyle(0x3d563a).fillEllipse(cx, cy - 20, 55, 46);
  graphics.fillStyle(lighter ? 0x64814a : 0x537446).fillEllipse(cx - 6, cy - 26, 45, 38);
  graphics.fillStyle(lighter ? 0x819558 : 0x6f8b4e).fillEllipse(cx - 12, cy - 35, 26, 15);
  block(graphics, 0x98a767, cx - 13, cy - 38, 7, 2, 0.65);
  block(graphics, 0x6f894f, cx + 10, cy - 18, 9, 2);
}

function drawSandbox(graphics, { x, y, width, height }) {
  block(graphics, 0x4b5239, x + 5, y + 6, width, height);
  block(graphics, 0x675745, x, y, width, height);
  block(graphics, 0x9c7c54, x + 2, y + 2, width - 4, height - 5);
  block(graphics, 0xc4aa71, x + 5, y + 5, width - 10, height - 10);
  block(graphics, 0xa99060, x + 25, y + 13, 10, 2);
  block(graphics, 0xdbbd82, x + 54, y + 29, 12, 2);
  block(graphics, 0xac654b, x + 12, y + 34, 7, 4);
  block(graphics, 0x78836a, x + 16, y + 31, 5, 2);
}

function drawBars(graphics, { x, y, width, height }) {
  shadow(graphics, x + width / 2 + 5, y + height, width + 9, 15);
  for (const dx of [2, 20, 41, 59]) {
    block(graphics, 0x4b5b57, x + dx, y, 3, height);
    block(graphics, 0x94a495, x + dx, y, 1, height);
  }
  block(graphics, 0xb9924e, x + 1, y + 1, width, 3);
  block(graphics, 0xd9b96d, x + 2, y + 1, width - 3, 1);
  block(graphics, 0x8a7555, x + 6, y + 16, width - 12, 2);
}

function drawYard(graphics, location) {
  const { width, height } = location.size;
  block(graphics, YARD.grass, 0, 0, width, height);
  for (let i = 0; i < 330; i += 1) {
    const x = (i * 127 + (i % 13) * 17) % width;
    const y = (i * 71 + (i % 7) * 21) % height;
    block(graphics, i % 3 ? YARD.darkGrass : YARD.blade, x, y, 1 + i % 4, 1);
  }

  block(graphics, YARD.edge, 69, 141, 534, 55);
  block(graphics, YARD.asphaltEdge, 74, 148, 524, 41);
  block(graphics, YARD.asphalt, 74, 150, 524, 35);
  block(graphics, YARD.asphaltEdge, 311, 183, 39, 53);
  block(graphics, YARD.asphalt, 314, 182, 33, 54);
  block(graphics, 0x586342, 220, 227, 268, 104);
  block(graphics, YARD.paving, 223, 229, 262, 98);
  for (let i = 0; i < 58; i += 1) {
    block(graphics, 0x8e856f, 77 + (i * 61) % 510, 152 + (i * 17) % 31, 3, 1);
  }
  for (let i = 0; i < 64; i += 1) {
    block(graphics, 0xb6a88a, 227 + (i * 37) % 254, 232 + (i * 21) % 91, 3, 1);
  }
  const props = Object.fromEntries(location.solids.map((solid) => [solid.id, solid]));
  drawHouse(graphics, props.house);
  drawEntrance(graphics, 330, 144);
  drawBench(graphics, props['left-bench']);
  drawBench(graphics, props['right-bench']);
  drawSandbox(graphics, props.sandbox);
  drawBars(graphics, props.bars);
  drawTree(graphics, props['tree-west'], false);
  drawTree(graphics, props['tree-east'], true);
  drawTree(graphics, props['tree-south'], true);
  drawTree(graphics, props['tree-corner'], false);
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

export function drawLocation(scene, location) {
  const graphics = scene.add.graphics().setDepth(0);
  if (location.key === 'yard') {
    drawYard(graphics, location);
  } else {
    drawStairwell(graphics);
  }
}
