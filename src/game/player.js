import walkUrl from '../assets/hero/walk.png';
import emptyWalkUrl from '../assets/hero/walk-empty.png';

const EMPTY_TEXTURE = 'hero-walk-empty';
const STICK_TEXTURE = 'hero-walk-stick';
const FRAME_WIDTH = 28;
const FRAME_HEIGHT = 24;
const FRAMES_PER_DIRECTION = 4;
const DIRECTIONS = { down: 0, left: 1, right: 2, up: 3 };
const DIRECTION_COUNT = Object.keys(DIRECTIONS).length;
const WALK_FRAMES = DIRECTION_COUNT * FRAMES_PER_DIRECTION;
const IDLE_VARIANTS = 3;
const SHEETS = [[EMPTY_TEXTURE, emptyWalkUrl], [STICK_TEXTURE, walkUrl]];
const UPPER_BODY_ROWS = 13;
const PROFILE_BELLY = {
  left: [[11, 13], [10, 14], [10, 15]],
  right: [[16, 14], [17, 15], [17, 16]],
};
const EYELIDS = {
  down: [[12, 8], [15, 8]],
  left: [[11, 7]],
  right: [[16, 7]],
  up: [],
};

export function preloadPlayer(scene) {
  for (const [key, url] of SHEETS) {
    if (!scene.textures.exists(key)) scene.load.image(`${key}-source`, url);
  }
}

function idleFrameIndex(row, variant) {
  return WALK_FRAMES + row * IDLE_VARIANTS + variant - 1;
}

function paintBreath(ctx, source, sourceY, x, y, direction, lift) {
  // Lift the head and shoulders together, keeping the legs and feet anchored.
  ctx.clearRect(x, y, FRAME_WIDTH, UPPER_BODY_ROWS);
  ctx.drawImage(source, 0, sourceY + lift, FRAME_WIDTH, UPPER_BODY_ROWS, x, y, FRAME_WIDTH, UPPER_BODY_ROWS);

  const belly = PROFILE_BELLY[direction];
  if (!belly) return;
  const outward = direction === 'left' ? -1 : 1;
  // The belly fills out behind the existing outline, including a held stick.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  for (const [column, row] of belly) {
    ctx.drawImage(source, column, sourceY + row, 1, 1, x + column + outward, y + row, 1, 1);
  }
  ctx.restore();
}

function paintIdleFrames(texture, source, direction, row) {
  const ctx = texture.getContext();
  const sourceY = row * FRAME_HEIGHT;
  const y = source.height + sourceY;
  for (let variant = 1; variant <= IDLE_VARIANTS; variant += 1) {
    const x = (variant - 1) * FRAME_WIDTH;
    ctx.drawImage(source, 0, sourceY, FRAME_WIDTH, FRAME_HEIGHT, x, y, FRAME_WIDTH, FRAME_HEIGHT);
    const lift = variant & 1;
    if (lift) paintBreath(ctx, source, sourceY, x, y, direction, lift);
    if (variant & 2) {
      for (const [left, top] of EYELIDS[direction]) {
        ctx.fillStyle = '#b99273';
        ctx.fillRect(x + left, y + top - lift, 1, 1);
        ctx.fillStyle = '#795441';
        ctx.fillRect(x + left, y + top + 1 - lift, 1, 1);
      }
    }
    texture.add(idleFrameIndex(row, variant), 0, x, y, FRAME_WIDTH, FRAME_HEIGHT);
  }
}

function preparePlayerTextures(scene) {
  for (const [key] of SHEETS) {
    if (scene.textures.exists(key)) continue;
    const sourceKey = `${key}-source`;
    const source = scene.textures.get(sourceKey).getSourceImage();
    const texture = scene.textures.createCanvas(key, source.width, source.height * 2);
    // Keep the walking rows at their original coordinates for the other player poses.
    texture.getContext().drawImage(source, 0, 0);
    for (const [direction, row] of Object.entries(DIRECTIONS)) {
      for (let step = 0; step < FRAMES_PER_DIRECTION; step += 1) {
        texture.add(row * FRAMES_PER_DIRECTION + step, 0, step * FRAME_WIDTH, row * FRAME_HEIGHT, FRAME_WIDTH, FRAME_HEIGHT);
      }
      paintIdleFrames(texture, source, direction, row);
    }
    texture.refresh();
    scene.textures.remove(sourceKey);
  }
}

export function createPlayer(scene, spawn) {
  preparePlayerTextures(scene);
  const player = scene.physics.add.sprite(spawn.x, spawn.y, EMPTY_TEXTURE, 0);
  player.setOrigin(0.5, 1).setCollideWorldBounds(true).setDepth(2);
  player.body.setSize(10, 7, false);
  player.body.setOffset((FRAME_WIDTH - 10) / 2, FRAME_HEIGHT - 7);
  return player;
}

export function setPlayerStick(player, equipped) {
  player.setTexture(equipped ? STICK_TEXTURE : EMPTY_TEXTURE, player.frame.name);
}

export function showPlayerFrame(player, direction, moving, time, idleVariant = 0) {
  const row = DIRECTIONS[direction];
  const step = moving ? Math.floor(time / 115) % FRAMES_PER_DIRECTION : 0;
  const frame = idleVariant ? idleFrameIndex(row, idleVariant) : row * FRAMES_PER_DIRECTION + step;
  if (player.frame.name !== frame) player.setFrame(frame);
}
