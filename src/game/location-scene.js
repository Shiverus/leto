import Phaser from 'phaser';
import { drawLocation } from '../world/draw-location.js';
import { canInteract, getMovement } from '../world/locations.js';
import { createPlayer, showPlayerFrame } from './player.js';

export class LocationScene extends Phaser.Scene {
  constructor(location, input, ui) {
    super(location.key);
    this.location = location;
    this.gameInput = input;
    this.ui = ui;
  }

  create(data) {
    const { size, solids } = this.location;
    const spawn = data?.spawn ?? this.location.spawn;
    this.direction = this.location.key === 'stairwell' ? 'up' : 'down';
    this.transitioning = false;
    this.physics.world.setBounds(0, 0, size.width, size.height);
    drawLocation(this, this.location);
    const collision = this.physics.add.staticGroup();

    for (const { x, y, width, height } of solids) {
      const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
      collision.add(zone);
    }

    this.player = createPlayer(this, spawn);
    this.physics.add.collider(this.player, collision);
    this.shadow = this.add.ellipse(spawn.x, spawn.y - 2, 15, 6, 0x262820, 0.28).setDepth(1);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, size.width, size.height);
    camera.centerOn(spawn.x, spawn.y);
    camera.startFollow(this.player, true, 1, 1);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.ui.showInteraction(''));

    showPlayerFrame(this.player, this.direction, false, 0);
    this.ui.locationReady(this);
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

  update(time) {
    if (this.paused || this.transitioning) return;

    const { player, shadow, location } = this;
    const { horizontal, vertical } = this.gameInput.movement();
    const moving = horizontal !== 0 || vertical !== 0;
    const velocity = getMovement(horizontal, vertical);
    player.setVelocity(velocity.x, velocity.y);
    shadow.setPosition(player.x, player.y - 2);

    if (vertical !== 0) this.direction = vertical < 0 ? 'up' : 'down';
    else if (horizontal !== 0) this.direction = horizontal < 0 ? 'left' : 'right';
    showPlayerFrame(player, this.direction, moving, time);

    const nearDoor = canInteract(player, location.trigger);
    this.ui.showInteraction(nearDoor ? location.trigger.label : '');
    if (this.gameInput.takeInteraction() && nearDoor) {
      this.transitioning = true;
      this.scene.start(location.trigger.target, { spawn: location.trigger.targetSpawn });
    }
  }

  snapshot() {
    return {
      scene: this.location.key,
      player: { x: this.player.x, y: this.player.y },
      camera: { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY },
      paused: this.paused,
    };
  }
}
