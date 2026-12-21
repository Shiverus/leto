const PALETTE = {
  ink: '#40392f', hair: '#73503a', litHair: '#9c704a', skin: '#e6b280',
  shirt: '#c16d4e', stripe: '#de9b68', shorts: '#526069', shoe: '#493e38',
};

function drawFrame(context, direction, step) {
  const back = direction === 'up';
  const side = direction === 'left' || direction === 'right';
  const nearLeft = direction === 'left';
  const put = (color, x, y, w, h) => {
    context.fillStyle = PALETTE[color];
    context.fillRect(x, y, w, h);
  };
  const bounce = step === 0 ? 0 : 1;

  put('ink', 4, 2 + bounce, 9, 8);
  put('hair', 5, 1 + bounce, 7, 5);
  put('litHair', 6, 2 + bounce, 4, 1);
  put(back ? 'hair' : 'skin', side && nearLeft ? 4 : 6, 6 + bounce, 6, 4);
  if (!back) {
    const eye = side && !nearLeft ? 11 : 6;
    put('ink', eye, 7 + bounce, 1, 1);
    if (!side) put('ink', 10, 7 + bounce, 1, 1);
  }
  put('ink', 4, 10 + bounce, 9, 8);
  put('shirt', 5, 10 + bounce, 7, 6);
  put('stripe', 6, 12 + bounce, 5, 1);
  put('skin', direction === 'right' ? 12 : 3, 13 + bounce, 2, 3);
  put('shorts', 5, 16, 7, 2);
  put('shoe', 5, step === 2 ? 17 : 18, 3, 2);
  put('shoe', 9, step === 1 ? 17 : 18, 3, 2);
}

export function addPlayerTextures(textures) {
  if (textures.exists('hero-down-0')) return;
  for (const direction of ['down', 'left', 'right', 'up']) {
    for (let step = 0; step < 3; step += 1) {
      const texture = textures.createCanvas(`hero-${direction}-${step}`, 16, 20);
      drawFrame(texture.getContext(), direction, step);
      texture.refresh();
    }
  }
}

export function createPlayer(scene, spawn) {
  addPlayerTextures(scene.textures);
  const player = scene.physics.add.sprite(spawn.x, spawn.y, 'hero-down-0');
  player.setOrigin(0.5, 1).setCollideWorldBounds(true).setDepth(2);
  player.body.setSize(10, 7, false);
  player.body.setOffset(3, 13);
  return player;
}

export function showPlayerFrame(player, direction, moving, time) {
  const step = moving ? [0, 1, 0, 2][Math.floor(time / 115) % 4] : 0;
  player.setTexture(`hero-${direction}-${step}`);
}
