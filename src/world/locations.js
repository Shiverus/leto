import { createWildGarden } from './wild-garden.js';
import { isNettleCut, nettleScale } from './nettle-cutting.js';
import { stairwellContent } from './stairwell-content.js';

export { cutNettle, isNettleCut, resetCutNettles } from './nettle-cutting.js';

export const VIEW = Object.freeze({ width: 384, height: 216 });
// Front-facing standing frame, excluding transparent pixels.
export const HERO_WIDTH = 11;
export const HERO_HEIGHT = 22;
export const PLAYER_SPEED = 117;
export const INTERACTION_DISTANCE = 26;

const ballPositions = new Map();
const pigeonPositions = new Map();
const airbornePigeons = new Set();

export function getBallPosition(prop) {
  return ballPositions.get(prop.id) ?? { x: prop.x, y: prop.y };
}

export function setBallPosition(id, position) {
  ballPositions.set(id, { x: position.x, y: position.y });
}

export function getPigeonPosition(prop) {
  return pigeonPositions.get(prop.id) ?? { x: prop.x, y: prop.y };
}

export function setPigeonPosition(id, position) {
  pigeonPositions.set(id, { x: position.x, y: position.y });
}

export function setPigeonAirborne(id, airborne) {
  if (airborne) airbornePigeons.add(id);
  else airbornePigeons.delete(id);
}

export function resetPigeons() {
  pigeonPositions.clear();
  airbornePigeons.clear();
}

export function activeSolids(location) {
  return location.solids.filter(({ id }) => !isNettleCut(id) && !airbornePigeons.has(id)).map((solid) => {
    const position = ballPositions.get(solid.id) ?? pigeonPositions.get(solid.id);
    if (position) return { ...solid, x: position.x - solid.width / 2, y: position.y - solid.height };
    const scale = nettleScale(solid.id);
    if (scale === 1) return solid;
    const width = Math.round(solid.width * scale);
    const height = Math.round(solid.height * scale);
    return { ...solid, x: solid.x + (solid.width - width) / 2, y: solid.y + solid.height - height, width, height };
  });
}

// Outdoor objects are positioned at the bottom of their sprite. The footprint
// extends upwards from this point, leaving room to walk behind taller objects.
function place(id, texture, x, y, footprint, options = {}) {
  return { id, texture, x, y, footprint, kind: texture, ...options };
}

function footprintOf({ id, x, y, footprint }) {
  const [width, height] = footprint;
  return { id, x: x - width / 2, y: y - height, width, height };
}

const courtyard = { x: 834, y: 398, width: 830, height: 736, radius: 46 };
const road = { x: 736, y: 314, width: 1024, height: 932, radius: 88 };
const northFacade = 240;
const lawnBottom = 322;
const entrances = [1034, 1320, 1606];
const entranceY = northFacade + 12;
const flightWidth = 3 * HERO_WIDTH;
export const stairwellLayout = {
  floor: { x: 86, y: 150, width: 212, height: 46 },
  entrance: { x: 176, y: 196, width: 32, height: 20 },
  floorUp: { x: 144, y: 92, width: flightWidth, height: 58 },
  floorDown: { x: 207, y: 92, width: flightWidth, height: 58 },
  landing: { x: 120, y: 93, width: 144, height: 37 },
  landingDown: { x: 144, y: 130, width: flightWidth, height: 64 },
  landingUp: { x: 207, y: 130, width: flightWidth, height: 64 },
  window: { x: 171, y: 34, width: 42, height: 35 },
};
const centerX = ({ x, width }) => x + Math.floor(width / 2);
const entranceSpawn = { x: centerX(stairwellLayout.entrance), y: stairwellLayout.entrance.y - 11 };
const stairwellKey = (entrance, floor) => entrance === 3 && floor === 1 ? 'stairwell' : `stairwell-${entrance}-${floor}`;
const landingKey = (entrance, floor) => `stairwell-${entrance}-${floor}-landing`;
const cellarOutside = place('cellar', 'cellar', 1252, 854, [160, 48], { pad: [222, 102] });
const cellarDoor = { x: cellarOutside.x + 49, y: cellarOutside.y + 10 };
const cellarStart = 96;
const cellarDoorSpacing = 47;
const cellarDoors = Array.from({ length: 9 }, (_, i) => cellarStart + 14 + i * cellarDoorSpacing);
const cellarLength = cellarDoors.length * cellarDoorSpacing + 48;
const cellarWidth = 4 * HERO_WIDTH;
const cellarCenterY = 126;
export const cellarLayout = {
  x: cellarStart, y: cellarCenterY - cellarWidth / 2, length: cellarLength, width: cellarWidth,
  doors: cellarDoors, doorHeight: 2 * HERO_HEIGHT, doorWidth: 2 * HERO_WIDTH,
  stairs: { x: 54, y: cellarCenterY - Math.floor(3 * HERO_WIDTH / 2), length: 42, width: 3 * HERO_WIDTH },
};
const cellarSpawn = { x: cellarLayout.x + 23, y: cellarCenterY };

const buildings = [
  { id: 'north-house', texture: 'house-front', x: 902, y: 0, width: 858, height: northFacade, artOffsetY: northFacade - 280 },
  { id: 'east-house', texture: 'house-back', x: 1760, y: 0, width: 160, height: 1320 },
  // Ten gates face the garage lane. The parallel row presents its roof and rear wall.
  { id: 'garage-north', texture: 'garages-front', x: 0, y: 110, width: 720, height: 170 },
  { id: 'garage-south', texture: 'garages-rear', x: 0, y: 420, width: 720, height: 168 },
  { id: 'garage-west-wall', texture: 'garage-wall', x: 0, y: 280, width: 28, height: 140 },
  { id: 'garage-rear-fence', texture: 'fence-horizontal', x: 0, y: 838, width: 670, height: 30 },
  { id: 'garage-west-fence', texture: 'fence-west', x: 0, y: 588, width: 24, height: 282 },
  { id: 'southwest-fence', texture: 'fence-side', x: 710, y: 936, width: 24, height: 384 },
];

const entranceBeds = [
  { id: 'entrance-bed-west', x: 738, width: 264 },
  { id: 'entrance-bed-one-two', x: 1066, width: 222 },
  { id: 'entrance-bed-two-three', x: 1352, width: 222 },
  { id: 'entrance-bed-east', x: 1638, width: 122 },
].map((bed) => ({ ...bed, y: northFacade, height: lawnBottom - northFacade }));

// Bumper-to-bumper parking leaves no route beyond the southern edge.
const parkedModels = [
  ['vaz-2101-cream', 106], ['gaz-3110-teal', 124],
  ['vaz-2105-red', 107], ['vaz-2106-olive', 107],
  ['vaz-2101-blue', 106], ['gaz-3110-beige', 124],
  ['vaz-2105-green', 107], ['vaz-2106-burgundy', 107],
];
let parkingX = 826;
const parkedCars = parkedModels.map(([texture, width], index) => {
  const x = parkingX + width / 2;
  parkingX += width + 6;
  return place(`parked-car-${index + 1}`, texture, x, 1300,
    [width - 2, texture.startsWith('gaz-') ? 54 : 48], { kind: 'car' });
});

const courtyardProps = [
  // Games near the north side of the lawn.
  place('swings', 'swing', 970, 484, [68, 12], { pad: [126, 78] }),
  place('slide-one', 'slide', 1205, 474, [72, 19], { pad: [138, 75] }),
  place('chess-table', 'chess', 1536, 482, [69, 26], { pad: [120, 76] }),
  place('chess-player', 'chess-player', 1536, 454, [50, 14]),
  place('tyres-one', 'tyres', 1057, 420, [72, 10]),
  place('carousel-one', 'carousel', 933, 620, [68, 30], { pad: [122, 92] }),
  place('sandbox-one', 'sand', 1090, 615, [78, 36], { kind: 'sandbox', pad: [137, 91] }),
  place('sandbox-two', 'sand', 1415, 620, [78, 36], { kind: 'sandbox', pad: [137, 91] }),
  place('ladder-climber', 'climber-bars', 1225, 632, [75, 12], { kind: 'climber', pad: [132, 68] }),

  // Sports equipment, the sloping cellar and the power hut.
  place('pullups-one', 'pullups', 919, 778, [108, 16], { pad: [148, 65] }),
  place('arch-climber', 'climber-arch', 1059, 764, [76, 25], { kind: 'climber', pad: [118, 78] }),
  place('globe-climber', 'climber-globe', 1430, 760, [56, 20], { kind: 'climber', pad: [114, 78] }),
  place('pullups-two', 'pullups', 1570, 768, [108, 16], { pad: [148, 65] }),
  cellarOutside,
  place('cellar-ball', 'ball', 1257, 891, [12, 10]),
  place('football-boy', 'football-boy', 1354, 887, [10, 7], { shadow: false }),
  place('power-shed', 'power-shed', 1586, 917, [113, 42], { pad: [157, 83], cacheGuard: 'power-nettle-door' }),
  ...[
    ['power-nettle-1', 1504, 876, 'nettle-wide', [46, 20]],
    ['power-nettle-2', 1548, 872, 'nettle-wide', [48, 21]],
    ['power-nettle-3', 1593, 870, 'nettle-wide', [48, 21]],
    ['power-nettle-4', 1638, 874, 'nettle-wide', [48, 21]],
    ['power-nettle-5', 1508, 921, 'nettle-wide', [48, 21]],
    ['power-nettle-6', 1552, 926, 'nettle-wide', [48, 21]],
    ['power-nettle-7', 1598, 924, 'nettle-wide', [48, 21]],
    ['power-nettle-8', 1644, 918, 'nettle-wide', [48, 21]],
    ['power-nettle-9', 1558, 963, 'nettle-wide', [48, 21]],
    ['power-nettle-10', 1612, 961, 'nettle-wide', [48, 21]],
    ['power-nettle-door', 1566, 943, 'nettle-wide', [34, 17]],
    ['power-nettle-southwest', 1519, 947, 'nettle', [27, 14]],
    ['power-nettle-southeast', 1639, 946, 'nettle', [27, 14]],
  ].map(([id, x, y, texture, footprint]) => place(id, texture, x, y, footprint, { cuttable: true })),
  place('tyres-two', 'tyres', 1277, 935, [72, 10]),

  // The quieter half of the yard, with the pigeon loft, carpet and laundry.
  place('pigeon-loft', 'loft', 914, 1032, [82, 25], { pad: [150, 73] }),
  place('pigeon-one', 'pigeon', 877, 1056, [12, 6], { refuge: { x: 12, y: 1289 } }),
  place('pigeon-two', 'pigeon', 939, 1060, [12, 6], { refuge: { x: 24, y: 1300 } }),
  place('pigeon-three', 'pigeon', 965, 1036, [12, 6], { refuge: { x: 12, y: 1314 } }),
  place('rug-beating-frame', 'rug', 1388, 1010, [99, 16], { pad: [136, 61] }),
  place('clothesline', 'laundry', 1210, 1030, [98, 9], { pad: [134, 54] }),
  place('slide-two', 'slide', 1490, 1045, [72, 19], { pad: [138, 75] }),
  place('carousel-two', 'carousel', 1558, 1100, [68, 30], { pad: [122, 92] }),
  place('flower-garden', 'flower-garden', 1356, 1093, [137, 28]),

  // Eight trees, five lilacs and six bird cherry bushes inside the ring.
  place('tree-1', 'tree-0', 878, 520, [14, 9], { kind: 'tree' }),
  place('tree-2', 'tree-1', 1146, 456, [14, 9], { kind: 'tree' }),
  place('tree-3', 'tree-2', 1394, 504, [14, 9], { kind: 'tree' }),
  place('tree-4', 'tree-4', 1626, 656, [14, 9], { kind: 'tree' }),
  place('tree-5', 'tree-3', 1026, 932, [14, 9], { kind: 'tree' }),
  place('tree-6', 'tree-1', 1426, 932, [14, 9], { kind: 'tree' }),
  place('tree-7', 'tree-2', 1646, 1128, [14, 9], { kind: 'tree' }),
  place('tree-8', 'tree-0', 1626, 508, [14, 9], { kind: 'tree' }),
  place('lilac-one', 'lilac-1', 1020, 540, [48, 23], { kind: 'lilac' }),
  place('lilac-two', 'lilac-2', 1300, 550, [48, 23], { kind: 'lilac' }),
  place('lilac-three', 'lilac-1', 879, 699, [48, 23], { kind: 'lilac' }),
  place('lilac-four', 'lilac-2', 1178, 967, [48, 23], { kind: 'lilac' }),
  place('lilac-five', 'lilac-1', 1460, 1120, [48, 23], { kind: 'lilac' }),
  place('cherry-one', 'cherry-1', 1307, 429, [55, 23], { kind: 'bird-cherry' }),
  place('cherry-two', 'cherry-2', 1538, 580, [55, 23], { kind: 'bird-cherry' }),
  place('cherry-three', 'cherry-1', 1149, 680, [55, 23], { kind: 'bird-cherry' }),
  place('cherry-four', 'cherry-2', 1323, 691, [55, 23], { kind: 'bird-cherry' }),
  place('cherry-five', 'cherry-1', 885, 877, [55, 23], { kind: 'bird-cherry' }),
  place('cherry-six', 'cherry-2', 1075, 1114, [55, 23], { kind: 'bird-cherry' }),
];

const perimeterProps = [
  place('north-tree-one', 'tree-0', 763, 254, [14, 9], { kind: 'tree' }),
  place('north-tree-two', 'tree-1', 855, 269, [14, 9], { kind: 'tree' }),
  place('north-hedge-one', 'hedge-1', 755, 280, [74, 45]),
  place('north-hedge-two', 'hedge-2', 826, 280, [74, 45]),
  place('north-hedge-three', 'hedge-1', 886, 280, [74, 45]),
  ...entrances.flatMap((x, index) => [
    place(`entrance-${index + 1}`, `entrance-${index + 1}`, x, entranceY, [42, 12], { shadow: false }),
    place(`entrance-${index + 1}-bench-left`, 'bench-left', x - 44, lawnBottom - 28, [16, 32]),
    place(`entrance-${index + 1}-bench-right`, 'bench-right', x + 44, lawnBottom - 28, [16, 32]),
  ]),
  ...entranceBeds.flatMap((bed, index) => {
    const count = Math.floor(bed.width / 110);
    return Array.from({ length: count }, (_, i) => place(
      `entry-flowers-${index + 1}-${i + 1}`, ['flowers-a', 'flowers-b', 'flowers-c'][(index + i) % 3],
      bed.x + bed.width * (i + 0.5) / count, bed.y + bed.height, [96, 16], { shadow: false },
    ));
  }),
  place('bicycle', 'bike', 1436, 327, [34, 8]),
  place('entry-bin-one', 'bin', entrances[0] - 44, lawnBottom - 9, [13, 9]),
  place('entry-bin-two', 'bin', entrances[1] - 44, lawnBottom - 9, [13, 9]),
  place('entry-bin-three', 'bin', entrances[2] - 44, lawnBottom - 9, [13, 9]),

  // Irregular mixture of eight permanent bushes and eight nettles between
  // the garage wall, the rear fence and the north end of the truck.
  place('garage-hedge-one', 'hedge-1', 718, 638, [71, 50]),
  place('garage-hedge-screen', 'hedge-1', 660, 722, [70, 34]),
  place('garage-hedge-two', 'hedge-2', 719, 738, [71, 52]),
  place('garage-hedge-three', 'hedge-1', 710, 790, [71, 52]),
  place('garage-hedge-four', 'hedge-2', 707, 808, [72, 20]),
  place('entry-bush-five', 'hedge-2', 659, 638, [74, 43]),
  place('entry-bush-six', 'hedge-1', 667, 800, [74, 45]),
  place('entry-bush-seven', 'hedge-2', 698, 758, [74, 45]),
  place('secret-nettle', 'nettle-wide', 720, 660, [48, 22], { cuttable: true }),
  place('secret-nettle-two', 'nettle', 711, 685, [48, 25], { cuttable: true }),
  place('secret-nettle-three', 'nettle-wide', 674, 665, [46, 24], { cuttable: true }),
  place('secret-nettle-four', 'nettle', 647, 685, [46, 22], { cuttable: true }),
  place('secret-nettle-five', 'nettle-wide', 625, 669, [42, 20], { cuttable: true }),
  place('secret-nettle-six', 'nettle', 746, 672, [38, 22], { cuttable: true }),
  place('secret-nettle-seven', 'nettle-wide', 685, 696, [42, 21], { cuttable: true }),
  place('secret-nettle-eight', 'nettle', 754, 747, [42, 21], { cuttable: true }),

  // Dense thickets leave a winding walkable strip and several tiny clearings.
  place('garage-grove-1', 'hedge-2', 49, 619, [78, 34]),
  place('garage-hedge-five', 'hedge-1', 54, 649, [81, 34]),
  place('garage-grove-3', 'hedge-2', 52, 759, [78, 43]),
  place('garage-grove-4', 'hedge-1', 57, 798, [81, 43]),
  place('garage-grove-5', 'hedge-2', 53, 838, [80, 43]),
  place('garage-grove-6', 'hedge-1', 129, 631, [79, 46]),
  place('garage-hedge-six', 'hedge-2', 125, 673, [78, 46]),
  place('garage-grove-8', 'hedge-1', 123, 752, [79, 46]),
  place('garage-grove-9', 'hedge-2', 128, 795, [78, 46]),
  place('garage-grove-10', 'hedge-1', 124, 838, [81, 46]),
  place('garage-grove-11', 'hedge-2', 198, 636, [80, 51]),
  place('garage-hedge-seven', 'hedge-1', 194, 684, [79, 51]),
  place('garage-grove-13', 'hedge-2', 201, 762, [80, 41]),
  place('garage-grove-14', 'hedge-1', 197, 800, [79, 41]),
  place('garage-grove-15', 'hedge-2', 193, 838, [78, 41]),
  place('garage-grove-16', 'hedge-1', 268, 623, [81, 38]),
  place('garage-hedge-eight', 'hedge-2', 273, 658, [80, 38]),
  place('garage-grove-18', 'hedge-1', 271, 788, [81, 53]),
  place('garage-grove-19', 'hedge-2', 267, 838, [80, 53]),
  place('garage-grove-20', 'hedge-2', 338, 634, [78, 49]),
  place('garage-hedge-nine', 'hedge-1', 343, 679, [81, 49]),
  place('garage-grove-22', 'hedge-2', 341, 792, [78, 50]),
  place('garage-grove-23', 'hedge-1', 337, 838, [81, 50]),
  place('garage-grove-24', 'hedge-1', 417, 636, [79, 51]),
  place('garage-hedge-ten', 'hedge-2', 413, 684, [78, 51]),
  place('garage-grove-26', 'hedge-1', 411, 759, [79, 43]),
  place('garage-grove-27', 'hedge-2', 416, 799, [78, 43]),
  place('garage-grove-28', 'hedge-1', 412, 838, [81, 43]),
  place('garage-grove-29', 'hedge-2', 487, 618, [80, 33]),
  place('garage-hedge-eleven', 'hedge-1', 483, 647, [79, 33]),
  place('garage-grove-31', 'hedge-2', 481, 761, [80, 42]),
  place('garage-grove-32', 'hedge-1', 486, 800, [79, 42]),
  place('garage-grove-33', 'hedge-2', 482, 838, [78, 42]),
  place('garage-grove-34', 'hedge-1', 558, 620, [81, 35]),
  place('garage-hedge-twelve', 'hedge-2', 554, 652, [80, 35]),
  place('garage-grove-36', 'hedge-1', 561, 738, [81, 53]),
  place('garage-grove-37', 'hedge-2', 557, 788, [80, 53]),
  place('garage-grove-38', 'hedge-1', 562, 838, [79, 53]),
  place('garage-grove-39', 'hedge-2', 621, 618, [78, 33]),
  place('garage-grove-40', 'hedge-1', 626, 648, [81, 33]),
  place('garage-grove-41', 'hedge-2', 624, 720, [78, 43]),
  place('garage-grove-42', 'hedge-1', 620, 759, [81, 43]),
  place('garage-grove-43', 'hedge-2', 625, 799, [80, 43]),
  place('garage-grove-44', 'hedge-1', 621, 838, [79, 43]),

  // Trunks sit in the thickets, with overlapping crowns of different shapes.
  place('garage-tree-one', 'tree-1', 77, 626, [14, 9], { kind: 'tree' }),
  place('garage-tree-two', 'tree-3', 201, 648, [14, 9], { kind: 'tree' }),
  place('garage-tree-three', 'tree-0', 350, 646, [14, 9], { kind: 'tree' }),
  place('garage-tree-four', 'tree-2', 504, 632, [14, 9], { kind: 'tree' }),
  place('garage-tree-five', 'tree-4', 617, 641, [14, 9], { kind: 'tree' }),
  place('garage-tree-six', 'tree-2', 94, 807, [14, 9], { kind: 'tree' }),
  place('garage-tree-seven', 'tree-0', 234, 791, [14, 9], { kind: 'tree' }),
  place('garage-tree-eight', 'tree-3', 378, 815, [14, 9], { kind: 'tree' }),
  place('garage-tree-nine', 'tree-1', 517, 801, [14, 9], { kind: 'tree' }),
  place('garage-tree-ten', 'tree-4', 630, 792, [14, 9], { kind: 'tree' }),
  place('gaz-66', 'truck-gaz66', 700, 936, [72, 136], {
    kind: 'truck',
    door: { left: 41, right: 61, top: -37, bottom: -7 },
    seat: { x: 15, y: -17 },
  }),

  place('zhiguli', 'car-zhiguli', 778, 1296, [0, 0]),
  ...parkedCars,
];

const cats = [
  place('cat-gray', 'cat', 40, 384, [10, 7], { coat: 'gray', pose: 'sit', shadow: false }),
  place('cat-black-white', 'cat', 772, 336, [16, 6], { coat: 'black-white', pose: 'prone', shadow: false }),
  place('cat-ginger', 'cat', 46, 660, [12, 7], { coat: 'ginger', pose: 'curled', shadow: false }),
  place('cat-white', 'cat', 1380, 921, [16, 6], { coat: 'white', pose: 'belly-up', shadow: false }),
  place('cat-calico', 'cat', 1746, 1214, [16, 6], { coat: 'calico', pose: 'side', shadow: false }),
];

const yardProps = [...courtyardProps, ...perimeterProps, ...cats, ...createWildGarden()];
const yardSolids = [
  ...buildings.map(({ id, x, y, width, height }) => ({ id, x, y, width, height })),
  { id: 'garage-six-left-door', x: 361, y: 280, width: 8, height: 7 },
  { id: 'garage-six-right-door', x: 423, y: 280, width: 8, height: 7 },
  ...entranceBeds,
  ...yardProps.filter(({ footprint }) => footprint[0] > 0).map(footprintOf),
  // The whole northern edge is sealed by the roof, the hedge and the facade.
  { id: 'north-garage-limit', x: 0, y: 0, width: 720, height: 110 },
  { id: 'north-garden-limit', x: 720, y: 0, width: 182, height: 280 },
  // Approximate the diagonal Zhiguli with narrow rectangles along its body.
  { id: 'zhiguli-rear', x: 725, y: 1248, width: 24, height: 45 },
  { id: 'zhiguli-rear-door', x: 748, y: 1235, width: 20, height: 59 },
  { id: 'zhiguli-cabin', x: 767, y: 1228, width: 22, height: 52 },
  { id: 'zhiguli-front-door', x: 788, y: 1220, width: 22, height: 53 },
  { id: 'zhiguli-hood', x: 809, y: 1222, width: 23, height: 35 },
];

export const yard = {
  key: 'yard',
  size: { width: 1920, height: 1320 },
  spawn: { x: entrances[2], y: 350 },
  courtyard,
  road,
  garageLane: { x: 28, y: 280, width: 708, height: 140 },
  entranceApron: { x: 736, y: northFacade, width: 1024, height: 420 - northFacade },
  parking: { x: 734, y: 1246, width: 1026, height: 74 },
  ballArea: { x: 1160, y: 854, width: 184, height: 106 },
  outsideAreas: [
    { x: 0, y: 0, width: 902, height: 110 },
    { x: 0, y: 868, width: 710, height: 452 },
  ],
  asphaltDetails: {
    manholes: [[1185, 359], [1686, 350], [783, 588], [1710, 845], [1020, 1191], [1500, 1200]],
    chalk: { x: 1714, y: 620 },
  },
  buildings,
  entranceBeds,
  props: yardProps,
  solids: yardSolids,
  paths: [
    { width: 25, points: [[970, 398], [962, 482], [925, 552], [933, 620], [965, 686], [919, 778], [954, 849], [914, 1032], [970, 1134]] },
    { width: 24, points: [[1205, 398], [1205, 474], [1165, 551], [1225, 632], [1202, 720], [1136, 795], [1177, 870], [1210, 1030], [1265, 1134]] },
    { width: 24, points: [[1664, 468], [1536, 482], [1493, 538], [1415, 620], [1430, 760], [1514, 821], [1586, 917], [1490, 1045], [1558, 1100], [1591, 1134]] },
    { width: 22, points: [[834, 575], [933, 620], [1090, 615], [1225, 632], [1415, 620], [1506, 647], [1664, 704]] },
    { width: 24, points: [[834, 819], [919, 778], [1059, 764], [1165, 852], [1252, 890], [1382, 843], [1430, 760], [1570, 768], [1664, 798]] },
    { width: 22, points: [[834, 1044], [914, 1032], [1062, 988], [1132, 1045], [1210, 1030], [1375, 1039], [1490, 1045], [1664, 1070]] },
  ],
  garagePaths: [],
  triggers: [
    ...entrances.map((x, index) => ({
      x, y: entranceY, label: 'E · Войти в подъезд', target: stairwellKey(index + 1, 1),
      targetSpawn: entranceSpawn, targetFacing: 'up',
    })),
    { ...cellarDoor, reach: 18, requiresOpenCellar: true, label: 'E · Спуститься в погреб',
      target: 'cellar-interior', targetSpawn: cellarSpawn, targetFacing: 'up' },
  ],
};

const { floor: floorPlatform, entrance: southDoor, floorUp, floorDown, landing, landingUp, landingDown } = stairwellLayout;

function stairwellWalls(walkable) {
  const edges = [...new Set([0, VIEW.height, ...walkable.flatMap(({ y, height }) => [y, y + height])])]
    .sort((a, b) => a - b);
  const walls = [];
  for (const [i, y] of edges.slice(0, -1).entries()) {
    const height = edges[i + 1] - y;
    const gaps = walkable.filter((area) => y >= area.y && y < area.y + area.height).sort((a, b) => a.x - b.x);
    let left = 0;
    for (const gap of gaps) {
      if (gap.x > left) walls.push({ x: left, y, width: gap.x - left, height });
      left = gap.x + gap.width;
    }
    if (left < VIEW.width) walls.push({ x: left, y, width: VIEW.width - left, height });
  }
  return walls;
}

function stairTrigger(flight, sign, target, targetSpawn) {
  const height = 12;
  const y = sign < 0 ? flight.y : flight.y + flight.height - height;
  return {
    x: centerX(flight), y: sign < 0 ? y + 10 : y + 2, target, targetSpawn,
    targetFacing: sign < 0 ? 'up' : 'down',
    walk: { x: flight.x + 5, y, width: flight.width - 10, height, axis: 'y', sign },
  };
}

export function canWalkThrough(player, trigger, velocity) {
  const { walk } = trigger;
  return Boolean(walk && velocity[walk.axis] * walk.sign > 0
    && player.x >= walk.x && player.x <= walk.x + walk.width
    && player.y >= walk.y && player.y <= walk.y + walk.height);
}
const furnitureFootprints = {
  bench: [36, 10], bicycle: [39, 7], chair: [18, 13], crate: [22, 12], ficus: [14, 10],
  paper: [17, 10], rug: [19, 8], stool: [16, 10],
};

function stairwellFurniture(furniture) {
  return furniture.flatMap(({ kind, x, y }, i) => {
    const footprint = furnitureFootprints[kind];
    return footprint ? [footprintOf({ id: `furniture-${i}`, x, y, footprint })] : [];
  });
}

const arriveOnFloor = (flight) => ({ x: centerX(flight), y: floorPlatform.y + 14 });
const arriveOnLanding = (flight) => ({ x: centerX(flight), y: landing.y + landing.height - 10 });

export const stairwells = stairwellContent.flatMap(({ paint, floors }, index) => floors.map((contents, floorIndex) => {
  const entrance = index + 1;
  const floor = floorIndex + 1;
  const topFloor = floor === floors.length;
  const walkable = [floorPlatform];
  const triggers = [];
  if (floor === 1) {
    walkable.push(southDoor);
    triggers.push({ ...stairTrigger(southDoor, 1, 'yard', { x: entrances[index], y: entranceY + 22 }), doorway: true });
  } else {
    walkable.push(floorDown);
    triggers.push(stairTrigger(floorDown, -1, landingKey(entrance, floor - 1), arriveOnLanding(landingUp)));
  }
  if (!topFloor) {
    walkable.push(floorUp);
    triggers.push(stairTrigger(floorUp, -1, landingKey(entrance, floor), arriveOnLanding(landingDown)));
  }
  const solids = [...stairwellWalls(walkable), ...stairwellFurniture(contents.furniture)];
  return {
    key: stairwellKey(entrance, floor), size: VIEW, spawn: floor === 1 ? entranceSpawn : arriveOnFloor(floorDown),
    triggers, solids,
    stairwell: { entrance, floor, topFloor, paint: { ...paint, wall: contents.wall, lit: contents.lit }, contents },
  };
}));

export const stairwellLandings = stairwellContent.flatMap(({ paint, floors, landings }, index) => landings.map((furniture, i) => {
  const entrance = index + 1;
  const floor = i + 1;
  const { wall, lit, window, fabric, sill } = floors[i];
  return {
    key: landingKey(entrance, floor), size: VIEW, spawn: arriveOnLanding(landingDown),
    solids: [...stairwellWalls([landing, landingDown, landingUp]), ...stairwellFurniture(furniture)],
    triggers: [
      stairTrigger(landingDown, 1, stairwellKey(entrance, floor), arriveOnFloor(floorUp)),
      stairTrigger(landingUp, 1, stairwellKey(entrance, floor + 1), arriveOnFloor(floorDown)),
    ],
    stairwell: { entrance, floor, betweenFloors: true, paint: { ...paint, wall, lit },
      contents: { window, fabric, sill, furniture } },
  };
}));

export const stairwell = stairwells.find(({ key }) => key === 'stairwell');

const cellarEnd = cellarLayout.x + cellarLength;
const cellarMapWidth = cellarEnd + 55;
const cellarBottom = cellarLayout.y + cellarWidth;
const cellarStairs = cellarLayout.stairs;
export const barsik = place('cat-tabby', 'cat', cellarEnd - 17, cellarCenterY, [10, 7],
  { coat: 'tabby', pose: 'groom', rescue: true });

export const cellarInterior = {
  key: 'cellar-interior', size: { width: cellarMapWidth, height: VIEW.height }, spawn: cellarSpawn, playerTint: 0xc3afa7,
  props: [barsik],
  solids: [
    { id: 'north-wall', x: 0, y: 0, width: cellarMapWidth, height: cellarLayout.y },
    { id: 'south-wall', x: 0, y: cellarBottom, width: cellarMapWidth, height: VIEW.height - cellarBottom },
    { id: 'stair-top', x: 0, y: cellarLayout.y, width: cellarStairs.x, height: cellarWidth },
    { id: 'stair-north-rail', x: cellarStairs.x, y: cellarLayout.y,
      width: cellarStairs.length, height: cellarStairs.y - cellarLayout.y },
    { id: 'stair-south-rail', x: cellarStairs.x, y: cellarStairs.y + cellarStairs.width,
      width: cellarStairs.length, height: cellarBottom - cellarStairs.y - cellarStairs.width },
    { id: 'end-wall', x: cellarEnd, y: cellarLayout.y, width: cellarMapWidth - cellarEnd, height: cellarWidth },
    footprintOf(barsik),
  ],
  triggers: [{ x: cellarStairs.x + 9, y: cellarCenterY, doorway: true, target: 'yard',
    walk: { x: cellarStairs.x, y: cellarStairs.y, width: 9, height: cellarStairs.width, axis: 'x', sign: -1 },
    targetSpawn: { x: cellarDoor.x, y: cellarDoor.y + 16 }, targetFacing: 'down' }],
};

export const locations = [yard, ...stairwells, ...stairwellLandings, cellarInterior];

export function getMovement(horizontal, vertical, speed = PLAYER_SPEED) {
  const length = Math.hypot(horizontal, vertical) || 1;
  return { x: horizontal * speed / length, y: vertical * speed / length };
}

export function canInteract(player, trigger) {
  return Math.hypot(player.x - trigger.x, player.y - trigger.y) <= (trigger.reach ?? INTERACTION_DISTANCE);
}
