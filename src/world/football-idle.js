export function footballIdleFrame(elapsed) {
  const tap = elapsed % 9400 - 6900;
  if (tap >= 0 && tap < 1170) {
    const step = tap % 390;
    return step < 120 ? 4 : step < 225 ? 5 : 0;
  }
  const breath = elapsed % 3360;
  const blink = elapsed % 4150 >= 4010;
  return Number(breath >= 980 && breath < 2250) + 2 * Number(blink);
}
