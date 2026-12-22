import walkUrl from '../assets/hero/walk.png';

const TEXTURE = 'hero-walk';
const FRAME_WIDTH = 28;
const FRAME_HEIGHT = 24;
const FRAMES_PER_DIRECTION = 4;
const DIRECTIONS = { down: 0, left: 1, right: 2, up: 3 };

export function preloadPlayer(scene) {
  if (!scene.textures.exists(TEXTURE)) {
    scene.load.spritesheet(TEXTURE, walkUrl, {
      frameWidth: FRAME_WIDTH,
      frameHeight: FRAME_HEIGHT,
    });
  }
}

export function createPlayer(scene, spawn) {
  const player = scene.physics.add.sprite(spawn.x, spawn.y, TEXTURE, 0);
  player.setOrigin(0.5, 1).setCollideWorldBounds(true).setDepth(2);
  player.body.setSize(10, 7, false);
  player.body.setOffset((FRAME_WIDTH - 10) / 2, FRAME_HEIGHT - 7);
  return player;
}

export function showPlayerFrame(player, direction, moving, time) {
  const step = moving ? Math.floor(time / 115) % FRAMES_PER_DIRECTION : 0;
  player.setFrame(DIRECTIONS[direction] * FRAMES_PER_DIRECTION + step);
}
