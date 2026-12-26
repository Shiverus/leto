import { FACING_VECTORS } from '../world/interaction.js';
import { LEG_SEGMENT, fixedLimb } from './boy-pose.js';

export const KICK_DURATION = 280;
export const KICK_IMPACT = 170;
const WIDTH = 44;
const HEIGHT = 38;
const FEET = 28;
const SOURCE_WIDTH = 28;
const SOURCE_HEIGHT = 24;
const DIRECTION_ROW = { down: 0, left: 1, right: 2, up: 3 };
const LEGS = { down: [-2, 2], up: [2, -2], left: [1, -1], right: [-1, 1] };

function pixelLine(ctx, x1, y1, x2, y2, color, width) {
  ctx.fillStyle = color;
  const count = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  for (let i = 0; i <= count; i += 1) {
    ctx.fillRect(Math.round(x1 + (x2 - x1) * i / count), Math.round(y1 + (y2 - y1) * i / count), width, width);
  }
}

function drawLeg(ctx, hipX, hipY, footX, footY, shoeDirection) {
  const hip = { x: hipX, y: hipY };
  const { joint: knee, end: foot } = fixedLimb(hip, { x: footX, y: footY }, LEG_SEGMENT, shoeDirection === 'left' ? 1 : -1);
  pixelLine(ctx, hip.x - 1, hip.y, knee.x - 1, knee.y, '#4a3426', 3);
  pixelLine(ctx, knee.x - 1, knee.y, foot.x - 1, foot.y - 1, '#4a3426', 3);
  pixelLine(ctx, knee.x, knee.y, foot.x, foot.y - 1, '#d8a578', 1);
  const toe = FACING_VECTORS[shoeDirection].x;
  const shoeX = Math.round(foot.x - (toe < 0 ? 3 : 1));
  const shoeY = Math.round(foot.y - 1);
  ctx.fillStyle = '#4b3225';
  ctx.fillRect(shoeX, shoeY, toe === 0 ? 3 : 5, 3);
  ctx.fillStyle = '#a47d52';
  ctx.fillRect(shoeX + 1, shoeY, toe === 0 ? 1 : 3, 1);
}

function poseTexture(scene, player, facing, launchDirection, phase) {
  const key = `hero-kick-${player.texture.key}-${facing}-${launchDirection}-${phase}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, WIDTH, HEIGHT);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  // Keep the approved head, clothes, hands and optional stick exactly as drawn.
  // Only the lower legs are replaced with the kick pose.
  const source = player.texture.getSourceImage();
  const originX = WIDTH / 2 - SOURCE_WIDTH / 2;
  const originY = FEET - SOURCE_HEIGHT;
  ctx.drawImage(source, 0, DIRECTION_ROW[facing] * SOURCE_HEIGHT,
    SOURCE_WIDTH, 20, originX, originY, SOURCE_WIDTH, 20);
  const [planted, kicking] = LEGS[facing];
  const center = WIDTH / 2;
  const vector = FACING_VECTORS[launchDirection];
  const extension = [-3, 7, 2][phase];
  const footX = center + kicking + vector.x * extension;
  const footY = FEET - 2 + vector.y * Math.round(extension * 0.6);
  drawLeg(ctx, center + planted, FEET - 5, center + planted, FEET - 2, facing);
  drawLeg(ctx, center + kicking, FEET - 5, footX, footY, facing);
  texture.refresh();
  return key;
}

export function drawKickPose(scene, action, player, facing) {
  const phase = action.elapsed < 75 ? 0 : action.elapsed < 205 ? 1 : 2;
  const key = poseTexture(scene, player, facing, action.launchDirection, phase);
  if (!action.sprite) {
    action.sprite = scene.add.image(Math.round(player.x), Math.round(player.y), key)
      .setOrigin(0.5, FEET / HEIGHT).setDepth(player.depth);
  } else {
    action.sprite.setTexture(key).setOrigin(0.5, FEET / HEIGHT);
  }
}
