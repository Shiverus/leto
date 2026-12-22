// The inaccessible land behind the southwest fence is planted once from a
// fixed seed. Best-candidate sampling gives irregular, close-growing plants
// without the telltale rows of a tiled garden.
const BOUNDS = { left: 0, top: 868, right: 710, bottom: 1320 };
const TREE_TYPES = [
  ['tree-0', 98, 144], ['tree-1', 96, 148], ['tree-2', 95, 143],
  ['tree-3', 90, 141], ['tree-4', 100, 148],
];
const SHRUB_TYPES = [
  ['hedge-1', 85, 67, 74, 43], ['hedge-2', 85, 67, 74, 43],
  ['cherry-1', 75, 54, 55, 23], ['cherry-2', 75, 54, 55, 23],
  ['wild-shrub-0', 52, 34, 46, 25], ['wild-shrub-1', 52, 34, 46, 25],
  ['wild-shrub-2', 52, 34, 46, 25], ['wild-shrub-3', 52, 34, 46, 25],
];

export function createWildGarden() {
  let seed = 20220817;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pick = (types) => types[Math.floor(random() * types.length)];
  const props = [];

  function plant(count, tree) {
    const placed = [];
    for (let i = 0; i < count; i += 1) {
      const [texture, width, height, shrubWidth, shrubHeight] = pick(tree ? TREE_TYPES : SHRUB_TYPES);
      const scale = tree ? 0.54 + random() * 0.27 : 0.88 + random() * 0.38;
      const halfWidth = width * scale / 2;
      const visibleHeight = height * scale;
      let position;
      let best = -Infinity;
      for (let attempt = 0; attempt < 18; attempt += 1) {
        const x = Math.round(BOUNDS.left + halfWidth + random() * (BOUNDS.right - BOUNDS.left - 2 * halfWidth));
        const y = Math.round(BOUNDS.top + visibleHeight + random() * (BOUNDS.bottom - BOUNDS.top - visibleHeight));
        const centerY = y - visibleHeight * 0.55;
        const spacing = placed.reduce((closest, point) => Math.min(closest, Math.hypot(x - point.x, centerY - point.centerY)), 130);
        const score = spacing + random() * 16;
        if (score > best) {
          position = { x, y, centerY };
          best = score;
        }
      }
      placed.push(position);
      props.push({
        id: `wild-${tree ? 'tree' : 'shrub'}-${i + 1}`,
        texture,
        x: position.x,
        y: position.y,
        scale,
        footprint: [Math.round((tree ? 14 : shrubWidth) * scale), Math.round((tree ? 9 : shrubHeight) * scale)],
        kind: tree ? 'tree' : 'wild-shrub',
      });
    }
  }

  plant(39, true);
  plant(145, false);
  return props;
}
