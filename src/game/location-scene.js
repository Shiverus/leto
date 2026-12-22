import Phaser from 'phaser';
import { drawLocation, preloadLocation } from '../world/draw-location.js';
import { activeSolids, canInteract, cutNettle, getMovement, isNettleCut } from '../world/locations.js';
import { createPlayer, preloadPlayer, setPlayerStick, showPlayerFrame } from './player.js';

export class LocationScene extends Phaser.Scene {
  constructor(location, input, ui) {
    super(location.key);
    this.location = location;
    this.gameInput = input;
    this.ui = ui;
  }

  preload() {
    preloadLocation(this, this.location);
    preloadPlayer(this);
  }

  create(data) {
    const { size } = this.location;
    const spawn = data?.spawn ?? this.location.spawn;
    this.direction = this.location.key === 'stairwell' ? 'up' : 'down';
    this.transitioning = false;
    this.stickEquipped = false;
    this.physics.world.setBounds(0, 0, size.width, size.height);
    ({ cuttableSprites: this.cuttableSprites, treeSprites: this.treeSprites }
      = drawLocation(this, this.location));
    const collision = this.physics.add.staticGroup();

    this.solidZones = new Map();
    for (const { id, x, y, width, height } of activeSolids(this.location)) {
      const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
      collision.add(zone);
      if (id) this.solidZones.set(id, zone);
    }

    this.player = createPlayer(this, spawn);
    if (this.location.key === 'yard') this.player.setDepth(spawn.y + 0.5);
    this.physics.add.collider(this.player, collision);
    this.shadow = this.add.ellipse(spawn.x, spawn.y - 2, 15, 6, 0x262820, 0.28).setDepth(1);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, size.width, size.height);
    camera.roundPixels = true;
    this.syncView();

    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncView, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncView, this);
      this.ui.showInteraction('');
    });

    showPlayerFrame(this.player, this.direction, false, 0);
    this.ui.locationReady(this);
  }

  syncView() {
    const { player, shadow, location } = this;
    const camera = this.cameras.main;
    // Arcade keeps sub-pixel precision. Only the camera and render-only shadow
    // are snapped, after physics has applied the movement for this frame.
    camera.setScroll(
      Math.round(camera.clampX(player.x - camera.width / 2)),
      Math.round(camera.clampY(player.y - camera.height / 2)),
    );
    shadow.setPosition(Math.round(player.x), Math.round(player.y) - 2);
    if (location.key === 'yard') player.setDepth(player.y + 0.5);
    for (const tree of this.treeSprites.values()) {
      const treeBottom = tree.y + tree.displayHeight;
      const heroHalfWidth = player.displayWidth / 2;
      const playerOverlapsTree = player.x + heroHalfWidth > tree.x && player.x - heroHalfWidth < tree.x + tree.displayWidth
        && player.y > tree.y && player.y - player.displayHeight < treeBottom;
      tree.setAlpha(playerOverlapsTree && player.y < treeBottom ? 0.34 : 1);
    }
  }

  setPause(paused) {
    this.paused = paused;
    this.player.setVelocity(0, 0);
    if (paused) {
      this.physics.world.pause();
    } else {
      this.physics.world.resume();
    }
  }

  setStickEquipped(equipped) {
    this.stickEquipped = equipped;
    setPlayerStick(this.player, equipped);
  }

  nearestNettle() {
    return (this.location.props ?? [])
      .filter(({ cuttable, id }) => cuttable && !isNettleCut(id))
      .map((prop) => ({ prop, distance: Math.hypot(this.player.x - prop.x, this.player.y - prop.y) }))
      .filter(({ distance }) => distance <= 44)
      .sort((a, b) => a.distance - b.distance)[0]?.prop;
  }

  removeNettle(nettle) {
    cutNettle(nettle.id);
    this.solidZones.get(nettle.id)?.destroy();
    this.cuttableSprites.get(nettle.id)?.destroy();
  }

  update(time) {
    if (this.paused || this.transitioning) return;

    const { player, location } = this;
    const { horizontal, vertical } = this.gameInput.movement();
    const moving = horizontal !== 0 || vertical !== 0;
    const velocity = getMovement(horizontal, vertical);
    player.setVelocity(velocity.x, velocity.y);

    if (vertical !== 0) this.direction = vertical < 0 ? 'up' : 'down';
    else if (horizontal !== 0) this.direction = horizontal < 0 ? 'left' : 'right';
    showPlayerFrame(player, this.direction, moving, time);

    const nettle = this.stickEquipped ? this.nearestNettle() : undefined;
    const nearDoor = canInteract(player, location.trigger);
    this.ui.showInteraction(nettle ? 'E · Срубить крапиву' : nearDoor ? location.trigger.label : '');
    const interacting = this.gameInput.takeInteraction();
    if (interacting && nettle) {
      this.removeNettle(nettle);
    } else if (interacting && nearDoor) {
      this.transitioning = true;
      this.scene.start(location.trigger.target, { spawn: location.trigger.targetSpawn });
    }
  }

  snapshot() {
    return {
      scene: this.location.key,
      player: { x: this.player.x, y: this.player.y },
      playerTexture: this.player.texture.key,
      camera: { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY },
      paused: this.paused,
      occludedTrees: [...this.treeSprites.entries()]
        .filter(([, tree]) => tree.alpha < 1)
        .map(([id]) => id),
    };
  }
}
