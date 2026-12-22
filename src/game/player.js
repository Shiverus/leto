import walkUrl from '../assets/hero/walk.png';
import emptyWalkUrl from '../assets/hero/walk-empty.png';

const EMPTY_TEXTURE = 'hero-walk-empty';
const STICK_TEXTURE = 'hero-walk-stick';
const FRAME_WIDTH = 28;
const FRAME_HEIGHT = 24;
const FRAMES_PER_DIRECTION = 4;
const DIRECTIONS = { down: 0, left: 1, right: 2, up: 3 };

export function preloadPlayer(scene) {
  for (const [key, url] of [[EMPTY_TEXTURE, emptyWalkUrl], [STICK_TEXTURE, walkUrl]]) {
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, url, {
        frameWidth: FRAME_WIDTH,
        frameHeight: FRAME_HEIGHT,
      });
    }
  }
}

export function createPlayer(scene, spawn) {
  const player = scene.physics.add.sprite(spawn.x, spawn.y, EMPTY_TEXTURE, 0);
  player.setOrigin(0.5, 1).setCollideWorldBounds(true).setDepth(2);
  player.body.setSize(10, 7, false);
  player.body.setOffset((FRAME_WIDTH - 10) / 2, FRAME_HEIGHT - 7);
  return player;
}

export function setPlayerStick(player, equipped) {
  player.setTexture(equipped ? STICK_TEXTURE : EMPTY_TEXTURE, player.frame.name);
}

export function showPlayerFrame(player, direction, moving, time) {
  const step = moving ? Math.floor(time / 115) % FRAMES_PER_DIRECTION : 0;
  player.setFrame(DIRECTIONS[direction] * FRAMES_PER_DIRECTION + step);
}
