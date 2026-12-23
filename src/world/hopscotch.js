const ROWS = [
  { numbers: [1], offset: -1, y: 0, width: 19, height: 15 },
  { numbers: [2, 3], offset: 0, y: -17, width: 35, height: 18 },
  { numbers: [4], offset: 1, y: -34, width: 18, height: 15 },
  { numbers: [5, 6], offset: -1, y: -51, width: 37, height: 18 },
  { numbers: [7], offset: -2, y: -68, width: 20, height: 16 },
  { numbers: [8, 9], offset: 1, y: -85, width: 34, height: 18 },
  { numbers: [10], offset: 0, y: -103, width: 21, height: 19 },
];

export function hopscotchRows(chalk) {
  return ROWS.map(({ numbers, offset, y, width, height }) => {
    const x = chalk.x + offset;
    const cy = chalk.y + y;
    const cells = numbers.map((number, i) => ({ number, x: x + (i - (numbers.length - 1) / 2) * width / numbers.length, y: cy }));
    return { x, y: cy, width, height, cells };
  });
}

export const HOP_SEQUENCE = [
  [0, 'right'], [1, 'both'], [2, 'left'], [3, 'both'], [4, 'right'], [5, 'both'], [6, 'left'],
  [6, 'right'], [5, 'both'], [4, 'left'], [3, 'both'], [2, 'right'], [1, 'both'], [0, 'right'],
];
