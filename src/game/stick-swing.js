import { FACING_VECTORS } from '../world/interaction.js';
import { fixedArms, pixelLine } from './boy-pose.js';

export const SWING_DURATION = 340;
export const SWING_IMPACT = 210;

const REST = { weight: 0, crouch: 0.2, lean: 0, turn: -0.45, reach: 3.8 };
const WINDUP = { weight: -1.3, crouch: 1.35, lean: -2.25, turn: -2.2, reach: 4.8 };
const IMPACT = { weight: 1.3, crouch: 0.7, lean: 2.85, turn: 0.15, reach: 5.9 };
const FOLLOW_THROUGH = { weight: 1.7, crouch: 1.35, lean: 3.1, turn: 0.76, reach: 4.8 };
const WINDUP_END = 139;
const FOLLOW_THROUGH_END = 254;

function blend(from, to, t) {
  return {
    weight: from.weight + (to.weight - from.weight) * t,
    crouch: from.crouch + (to.crouch - from.crouch) * t,
    lean: from.lean + (to.lean - from.lean) * t,
    turn: from.turn + (to.turn - from.turn) * t,
    reach: from.reach + (to.reach - from.reach) * t,
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

function swingMotion(elapsed) {
  if (elapsed < WINDUP_END) return blend(REST, WINDUP, smooth(elapsed / WINDUP_END));
  if (elapsed < SWING_IMPACT) {
    const t = (elapsed - WINDUP_END) / (SWING_IMPACT - WINDUP_END);
    return blend(WINDUP, IMPACT, t * t);
  }
  if (elapsed < FOLLOW_THROUGH_END) {
    const t = (elapsed - SWING_IMPACT) / (FOLLOW_THROUGH_END - SWING_IMPACT);
    return blend(IMPACT, FOLLOW_THROUGH, 1 - (1 - t) ** 2);
  }
  return blend(FOLLOW_THROUGH, REST, smooth((elapsed - FOLLOW_THROUGH_END) / (SWING_DURATION - FOLLOW_THROUGH_END)));
}

export function stickSwingFrame(player, facing, elapsed) {
  const { weight, crouch, lean: twist, turn, reach } = swingMotion(elapsed);
  const forward = FACING_VECTORS[facing];
  const grip = facing === 'down' || facing === 'left' ? 0 : 1;
  const side = grip === 0 ? -1 : 1;
  const px = Math.round(player.x);
  const py = Math.round(player.y);
  const x = px + (forward.x || side * 0.45) * weight;
  const y = py - 6 + crouch + forward.y * weight * 0.65;
  const lean = (forward.x || side * 0.65) * twist;
  const direction = forward.x
    ? { x: forward.x * Math.cos(turn), y: Math.sin(turn) }
    : { x: -side * Math.sin(turn), y: forward.y * Math.cos(turn) };
  const { shoulders } = fixedArms({ x, y }, undefined, lean);
  const hands = shoulders.map((shoulder, index) => index === grip
    ? { x: shoulder.x + direction.x * reach, y: shoulder.y + direction.y * reach }
    : { x: shoulder.x - direction.x * 2.8 - side, y: shoulder.y + 3 - direction.y * 1.3 });
  const feet = [{ x: px - 2.5, y: py - 0.25 }, { x: px + 2.5, y: py - 0.25 }];
  return { x, y, facing, lean, hands, feet, depth: player.y + 0.5, grip, direction };
}

export function drawStickSwing(swing, player, facing, elapsed) {
  const frame = stickSwingFrame(player, facing, elapsed);
  const { hands } = swing.pose.draw(frame);
  const wrist = hands[frame.grip];
  const { x, y } = frame.direction;
  const point = (along, across = 0) => ({
    x: wrist.x + x * along - y * across,
    y: wrist.y + y * along + x * across,
  });
  const g = swing.tool.clear().setDepth(player.y + (facing === 'up' ? 0.25 : 0.58));
  pixelLine(g, point(-1), point(13), 0x493321, 3);
  pixelLine(g, wrist, point(13), 0xb48b58, 1);
  pixelLine(g, point(10), point(13, -3), 0x805e3b, 2);
  pixelLine(g, wrist, wrist, 0xe4b288, 2);
}
