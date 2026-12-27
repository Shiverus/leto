import { randomFrom } from './interior-pixels.js';

const entranceThemes = [
  {
    paint: { plaster: '#c6bdab', shade: '#265a54', rail: '#527b6d', ink: '#ad633c' },
    floors: [
      { wall: '#387769', lit: '#578f7e', window: 'curtains', fabric: '#c1ad8f', style: 'tidy', base: 4, mark: 'sun',
        furniture: [['bench', 112, 177], ['ficus', 276, 171], ['geranium', 249, 193], ['umbrella', 93, 190]], sill: ['paper', 'violet'] },
      { wall: '#46795f', lit: '#6c9877', window: 'dusty', style: 'quiet', base: 3,
        furniture: [['geranium', 141, 169], ['rug', 277, 186], ['rubber-boots', 105, 189]], sill: ['tin'] },
      { wall: '#3b6962', lit: '#587d75', window: 'cracked', style: 'cluttered', base: 4, mark: 'lines',
        furniture: [['crate', 111, 164], ['stool', 265, 188], ['jars', 246, 169], ['broom', 94, 186],
          ['paper', 129, 191], ['bottle', 286, 176], ['rubber-boots', 102, 194], ['rug', 141, 172],
          ['tin', 284, 193]], sill: ['bottle', 'jars'] },
      { wall: '#407b70', lit: '#639a8b', window: 'curtains', fabric: '#b6a0a1', style: 'tidy', base: 4,
        furniture: [['umbrella', 126, 194], ['violet', 255, 167], ['chair', 280, 185], ['aloe', 106, 165]], sill: ['tin', 'paper'] },
      { wall: '#5c8068', lit: '#7f9a7b', window: 'peeled', style: 'cluttered', base: 4, mark: 'kite',
        furniture: [['aloe', 105, 190], ['jars', 280, 162], ['paper', 264, 195], ['crate', 260, 177],
          ['watering-can', 141, 173]], sill: ['bottle'] },
    ],
  },
  {
    paint: { plaster: '#bebdc0', shade: '#314e66', rail: '#6c9296', ink: '#b2634d' },
    floors: [
      { wall: '#446f85', lit: '#658fa1', window: 'curtains', fabric: '#aeb8a1', style: 'tidy', base: 3,
        furniture: [['paper', 118, 190], ['stool', 283, 170], ['violet', 245, 187]], sill: ['violet'] },
      { wall: '#536d86', lit: '#7a95a8', window: 'dusty', style: 'cluttered', base: 4, mark: 'sun',
        furniture: [['rubber-boots', 107, 165], ['broom', 284, 194], ['crate', 262, 172],
          ['paper', 144, 192], ['bottle', 265, 192], ['jars', 95, 185]], sill: ['jars'] },
      { wall: '#436b7b', lit: '#678b99', window: 'cracked', style: 'quiet', base: 3,
        furniture: [['bicycle', 118, 190], ['crate', 272, 182], ['tin', 279, 163]], sill: ['tin'] },
      { wall: '#4a7981', lit: '#69979e', window: 'curtains', fabric: '#c8ad84', style: 'tidy', base: 4, mark: 'kite',
        furniture: [['bench', 269, 174], ['watering-can', 111, 192], ['geranium', 119, 167],
          ['aloe', 245, 193], ['bottle', 284, 161]], sill: ['geranium'] },
      { wall: '#525e75', lit: '#79829c', window: 'peeled', style: 'cluttered', base: 4,
        furniture: [['chair', 104, 178], ['rug', 281, 186], ['crate', 132, 192], ['tin', 245, 164],
          ['paper', 274, 164], ['broom', 240, 196]], sill: ['bottle', 'paper'] },
    ],
  },
  {
    paint: { plaster: '#cbc0a7', shade: '#635d3e', rail: '#91906e', ink: '#8b5845' },
    floors: [
      { wall: '#86774f', lit: '#aaa06e', window: 'dusty', style: 'quiet', base: 3,
        furniture: [['ficus', 136, 185], ['crate', 258, 183], ['tin', 278, 164]], sill: ['tin'] },
      { wall: '#888054', lit: '#aca772', window: 'curtains', fabric: '#b8c3a0', style: 'tidy', base: 4, mark: 'lines',
        furniture: [['stool', 107, 191], ['rubber-boots', 278, 174], ['geranium', 100, 168],
          ['aloe', 251, 189]], sill: ['bottle', 'violet'] },
      { wall: '#7d704d', lit: '#a49868', window: 'cracked', style: 'quiet', base: 3,
        furniture: [['broom', 144, 174], ['jars', 282, 191], ['paper', 258, 164]], sill: ['aloe'] },
      { wall: '#8a7654', lit: '#b39b72', window: 'peeled', style: 'cluttered', base: 5, mark: 'sun',
        furniture: [['chair', 102, 171], ['paper', 286, 162], ['crate', 270, 193], ['bottle', 239, 189],
          ['rubber-boots', 126, 187], ['bicycle', 267, 174], ['tin', 96, 193], ['rug', 135, 165],
          ['broom', 96, 183], ['jars', 239, 162]], sill: ['tin', 'violet'] },
      { wall: '#827e59', lit: '#aca477', window: 'curtains', fabric: '#c2a7a0', style: 'tidy', base: 5, mark: 'kite',
        furniture: [['watering-can', 105, 178], ['geranium', 259, 191], ['violet', 283, 161],
          ['ficus', 277, 178], ['bench', 132, 190], ['aloe', 96, 194]], sill: ['jars', 'bottle'] },
    ],
  },
];

const wallSlots = [
  ...[98, 119, 141, 240, 263, 285].flatMap((x) => [130, 143].map((y) => ({ x, y, area: 'wall' }))),
  ...[152, 163, 221, 232].flatMap((x) => [34, 52, 72].map((y) => ({ x, y, area: 'wall' }))),
];
const floorSlots = [92, 105, 119, 132, 148, 235, 247, 262, 277, 290]
  .flatMap((x) => [157, 169, 183, 195].map((y) => ({ x, y, area: 'floor' })));
const accentKinds = {
  tidy: { wall: ['tag', 'hook', 'tape', 'dab'], floor: ['tile-chip', 'doily', 'leaf', 'tile-chip'] },
  quiet: { wall: ['tag', 'scuff', 'peel', 'dab'], floor: ['tile-chip', 'paper', 'stain', 'leaf'] },
  cluttered: { wall: ['peel', 'scuff', 'tag', 'tape'], floor: ['paper', 'lid', 'rubbish', 'stain'] },
};

const landingFurniture = [
  [
    [['geranium', 133, 120], ['tin', 249, 109]],
    [['broom', 253, 125], ['crate', 133, 110], ['bottle', 245, 112]],
    [['violet', 248, 113], ['rubber-boots', 136, 122], ['paper', 227, 104]],
    [['chair', 248, 122], ['aloe', 133, 115], ['watering-can', 251, 102]],
  ],
  [
    [['ficus', 135, 117], ['paper', 249, 125]],
    [['stool', 247, 118], ['jars', 133, 109], ['umbrella', 128, 125]],
    [['crate', 248, 112], ['tin', 254, 126], ['bottle', 135, 123]],
    [['bench', 189, 105], ['violet', 130, 118], ['rug', 247, 112], ['paper', 251, 126]],
  ],
  [
    [['rubber-boots', 129, 119], ['aloe', 252, 116]],
    [['tin', 136, 112], ['broom', 252, 123], ['geranium', 230, 105]],
    [['stool', 134, 112], ['watering-can', 248, 116], ['paper', 129, 125]],
    [['jars', 130, 115], ['ficus', 252, 117], ['crate', 229, 106], ['umbrella', 134, 126]],
  ],
];

const furnitureAt = (pieces) => pieces.map(([kind, x, y]) => ({ kind, x, y }));

function furnish(plan, entrance, floor) {
  const furniture = furnitureAt(plan.furniture);
  const random = randomFrom(1200 + entrance * 71 + floor * 13);
  const slots = [...wallSlots, ...floorSlots]
    .filter(({ x, y, area }) => area === 'wall'
      ? !(floor === 0 && y > 120 && x < 148)
      : furniture.every((prop) => Math.abs(prop.x - x) > 14 || Math.abs(prop.y - y) > 10));
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const count = plan.base * 6 - furniture.length - plan.sill.length - 1 - Number(Boolean(plan.mark));
  const accents = slots.slice(0, count).map((slot) => {
    const kinds = accentKinds[plan.style][slot.area];
    return { ...slot, kind: kinds[Math.floor(random() * kinds.length)] };
  });
  return { ...plan, furniture, accents };
}

export const stairwellContent = entranceThemes.map(({ paint, floors }, entrance) => ({
  paint,
  floors: floors.map((plan, index) => furnish(plan, entrance, index)),
  landings: landingFurniture[entrance].map(furnitureAt),
}));
