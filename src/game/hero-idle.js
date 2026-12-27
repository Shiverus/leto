import { BoyPose } from './boy-pose.js';

export const IDLE_WAIT = 60_000;
export const IDLE_ACTION_DURATION = 20_000;
const IDLE_CYCLE = IDLE_WAIT + IDLE_ACTION_DURATION;
const FULL_TURN = 2 * Math.PI;
const SIDES = [-1, 1];

function easeInOut(time, start, end, edge) {
  const blend = Math.max(0, Math.min(1, (time - start) / edge, (end - time) / edge));
  return blend * blend * (3 - 2 * blend);
}

function yawn(time, { x, y, stick }) {
  const amount = easeInOut(time, 500, 8100, 1400) + 0.8 * easeInOut(time, 10_000, 18_800, 1800);
  if (!amount) return null;
  const freeHand = stick ? 1 : -1;
  return {
    facing: 'down',
    lean: freeHand * 1.5 * amount,
    yawn: amount > 0.55,
    hands: SIDES.map((side) => side === freeHand
      ? { x: x + side * (5 - 3 * amount), y: y - 8 * amount }
      : { x: x + side * (5 + amount), y: y - amount }),
  };
}

function scuff(time, { x, y, facing }) {
  const amount = easeInOut(time, 300, 8500, 850) + easeInOut(time, 9800, 19_600, 1000);
  if (!amount) return null;
  const side = facing === 'left' ? -1 : 1;
  const scrape = (1 - Math.cos(time / 1750 * FULL_TURN)) / 2;
  return {
    facing: side < 0 ? 'left' : 'right',
    lean: side * amount * (1.1 - 2.8 * scrape),
    feet: SIDES.map((foot) => ({
      x: x + foot * 2 + (foot === side ? side * (5 * scrape - 1) * amount : 0),
      y: y + 6 - (foot === side ? 2.4 * scrape * amount : 0),
    })),
  };
}

function dance(time, { x, y }) {
  const amount = easeInOut(time, 150, 9800, 650) + easeInOut(time, 10_500, 19_850, 750);
  if (!amount) return null;
  const beat = Math.sin(time / 1280 * FULL_TURN);
  const step = beat * amount;
  return {
    facing: 'down',
    x: x + 1.2 * step,
    y: y + Math.abs(step),
    lean: 2.8 * step,
    hands: SIDES.map((side) => ({
      x: x + side * (5 + 3 * amount), y: y - (4 + side * 3.7 * beat) * amount,
    })),
    feet: SIDES.map((side) => ({
      x: x + side * (2 + amount), y: y + 6 - 3.3 * Math.max(0, side * step),
    })),
  };
}

function stretch(time, { x, y, stick }) {
  const left = easeInOut(time, 350, 8900, 1700);
  const right = easeInOut(time, 10_150, 19_600, 1700);
  const amount = left + right;
  if (!amount) return null;
  const lean = 3.3 * (right - left);
  return {
    facing: 'down',
    lean,
    hands: SIDES.map((side) => ({
      x: x + side * 5 + lean,
      y: y - (stick && side < 0 ? 4 : 11 + side * (right - left)) * amount,
    })),
  };
}

function lookAround(time, { x, y, stick }) {
  const left = easeInOut(time, 450, 5600, 500);
  const right = easeInOut(time, 6150, 10_850, 550);
  const scratch = easeInOut(time, 11_400, 19_750, 1050);
  if (!left && !right && !scratch) return null;
  const glance = left ? 'left' : right ? 'right' : 'up';
  const freeHand = stick ? -1 : 1;
  return {
    facing: glance,
    lean: 1.5 * (right - left) + freeHand * scratch,
    hands: SIDES.map((side) => ({
      x: x + side * (5 + scratch),
      y: y - (side === freeHand ? (10.6 + Math.sin(time / 360 * FULL_TURN)) * scratch : 0),
    })),
  };
}

const MOTIONS = { yawn, scuff, dance, stretch, lookAround };
const ACTIONS = Object.keys(MOTIONS);

export function advanceIdleClock(clock, delta, random = Math.random) {
  const time = clock.elapsed + delta;
  const elapsed = time % IDLE_CYCLE;
  if (elapsed < IDLE_WAIT) return { elapsed, action: null };
  const action = time < IDLE_CYCLE && clock.action
    ? clock.action : ACTIONS[Math.floor(random() * ACTIONS.length)];
  return { elapsed, action };
}

export function standingVariant(time, facing) {
  const breath = time % 3250;
  const blink = time % 9250;
  const closed = facing !== 'up' && ((blink >= 3850 && blink < 3980) || (blink >= 8590 && blink < 8720));
  return Number(breath >= 980 && breath < 2180) + 2 * Number(closed);
}

export function idleActionPose(action, time, position, facing, stick) {
  const x = Math.round(position.x);
  const y = Math.round(position.y) - 7;
  const pose = { x, y, facing, stick };
  const motion = MOTIONS[action](time, pose);
  return motion && { ...pose, ...motion };
}

export class HeroIdle {
  constructor(scene, player, tint) {
    this.scene = scene;
    this.player = player;
    this.tint = tint;
    this.clock = { elapsed: 0, action: null };
  }

  hidePose() {
    if (this.pose?.head.visible) {
      this.pose.setVisible(false);
      this.player.setAlpha(1);
    }
  }

  reset() {
    if (this.clock.elapsed > 0) this.clock = { elapsed: 0, action: null };
    this.hidePose();
  }

  advance(delta, facing, stick) {
    this.clock = advanceIdleClock(this.clock, delta);
    const { elapsed, action } = this.clock;
    const frame = action && idleActionPose(action, elapsed - IDLE_WAIT, this.player, facing, stick);
    if (frame) {
      this.pose ??= new BoyPose(this.scene, this.tint);
      this.pose.draw({ ...frame, depth: this.player.depth });
      this.pose.setVisible(true);
      this.player.setAlpha(0);
    } else {
      this.hidePose();
    }
    return standingVariant(elapsed, facing);
  }
}
