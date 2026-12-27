import Phaser from 'phaser';
import { drawLocation, preloadLocation } from '../world/draw-location.js';
import { activeSolids, barsik, canInteract, canWalkThrough, cellarInterior, getBallPosition, getMovement, isNettleCut,
  resetPigeons, setBallPosition } from '../world/locations.js';
import { findNettleTarget } from '../world/interaction.js';
import { ballFlightFrame, findBallKick, planBallFlight } from '../world/ball.js';
import { advanceLeafBurst, createLeafBurst, updateNettleArt } from '../world/nettle-effects.js';
import { nettleDamage, nettleScale, nettleStage, strikeNettle } from '../world/nettle-cutting.js';
import { createPlayer, preloadPlayer, setPlayerStick, showPlayerFrame } from './player.js';
import { HeroIdle } from './hero-idle.js';
import { drawStickSwing, SWING_DURATION, SWING_IMPACT } from './stick-swing.js';
import { BoyPose } from './boy-pose.js';
import { drawKickPose, KICK_DURATION, KICK_IMPACT } from './kick-pose.js';
import { drawEatingPose, EATING_DURATION } from './eating-pose.js';
import { findTruckDoor, truckSeat } from '../world/truck.js';
import { drawTruckDriver } from './truck-driver.js';
import { canClimbCellar, walkCellar } from '../world/cellar.js';
import { CellarDoor } from './cellar-door.js';
import { PigeonFlock } from '../world/pigeons.js';
import { findPullupTarget, Pullups } from './pullups.js';
import { findArchTarget, ArchClimber } from './arch-climber.js';
import { findSlideTarget, SlideRide } from './slide.js';
import { findSwingTarget, SwingRide } from './swing-ride.js';
import { findCarouselTarget, CarouselRide } from './carousel.js';
import { findGlobeTarget, GlobeClimber } from './globe-climber.js';
import { findLadderTarget, LadderClimber } from './ladder-climber.js';
import { findTyreTarget, TyreWalk } from './tyre-walk.js';
import { findSandboxTarget, SandboxPlay } from './sandbox-play.js';
import { findHopscotchTarget, Hopscotch } from './hopscotch.js';
import { YardCats, findCatTarget } from '../world/cats.js';
import { CatPet } from './cat-pet.js';
import { advancePullupFatigue } from '../world/pullup-motion.js';
import { DIZZINESS_DURATION, dizzyCameraRoll, dizzyMovement } from '../world/swing-motion.js';
import { YardRug } from '../world/rug.js';
import { RugBeating } from './rug-beating.js';
import { findYardObject } from '../world/yard-objects.js';
import { BenchRest } from './bench-rest.js';
import { PenaltyShootout } from './penalty-shootout.js';
import { footballIdleFrame } from '../world/football-idle.js';

export class LocationScene extends Phaser.Scene {
  constructor(location, input, ui, playerState) {
    super(location.key);
    this.location = location;
    this.gameInput = input;
    this.ui = ui;
    this.playerState = playerState;
    this.pullupFatigue = playerState.pullupFatigue;
  }

  preload() {
    preloadLocation(this, this.location);
    preloadPlayer(this);
  }

  create(data) {
    const { size } = this.location;
    const spawn = data?.spawn ?? this.location.spawn;
    this.direction = data?.facing ?? 'down';
    this.transitioning = false;
    this.doorwayExit = null;
    this.stickEquipped = false;
    this.swing = null;
    this.leafBursts = [];
    this.kick = null;
    this.eating = null;
    this.truckRide = null;
    this.playground = null;
    this.carouselVisuals = new Map();
    this.onCellar = false;
    this.ballMotions = new Map();
    this.manholeMotion = null;
    this.physics.world.setBounds(0, 0, size.width, size.height);
    if (this.location.key === 'yard') resetPigeons();
    const art = drawLocation(this, this.location);
    ({ cuttableSprites: this.cuttableSprites, treeSprites: this.treeSprites, balls: this.balls } = art);
    this.wind = art.wind;
    this.stairwellLight = art.stairwellLight;
    this.chessPlayer = this.children.getByName('chess-player');
    this.footballBoy = this.children.getByName('football-boy');
    this.idleTime = 0;
    const cellar = this.location.props?.find(({ kind }) => kind === 'cellar');
    this.cellarDoor = cellar ? new CellarDoor(this, cellar) : null;
    const collision = this.physics.add.staticGroup();

    this.solidZones = new Map();
    for (const { id, x, y, width, height } of activeSolids(this.location)) {
      const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
      collision.add(zone);
      if (id) this.solidZones.set(id, zone);
    }

    this.pigeons = new PigeonFlock(this.location, art.pigeons, art.loft, this.solidZones);
    this.cats = new YardCats(this, this.location);
    if (this.location === cellarInterior && this.playerState.barsikRescued) this.removeBarsik();
    const rug = this.location.props?.find(({ kind }) => kind === 'rug');
    this.rug = rug ? new YardRug(this, rug, this.playerState.rug) : null;
    this.player = createPlayer(this, spawn);
    this.heroIdle = new HeroIdle(this, this.player, this.location.playerTint);
    this.player.setDepth(spawn.y + 0.5);
    if (this.location.playerTint) this.player.setTint(this.location.playerTint);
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
    const view = this.playground?.cameraView;
    const cameraTarget = view ?? this.playground?.cameraTarget ?? player;
    const rotation = view?.rotation ?? dizzyCameraRoll(this.playerState.dizzyRemaining);
    const cosine = Math.cos(rotation);
    const sine = Math.abs(Math.sin(rotation));
    const rotatedWidth = camera.width * cosine + camera.height * sine;
    const rotatedHeight = camera.height * cosine + camera.width * sine;
    // Fit the rotated view inside the map, even in a room the size of the viewport.
    const zoom = view?.zoom ?? Math.max(1, rotatedWidth / location.size.width, rotatedHeight / location.size.height);
    const halfWidth = Math.min(location.size.width, rotatedWidth / zoom) / 2;
    const halfHeight = Math.min(location.size.height, rotatedHeight / zoom) / 2;
    camera.setRotation(rotation).setZoom(zoom);
    camera.setScroll(
      Phaser.Math.Clamp(Math.round(cameraTarget.x), halfWidth, location.size.width - halfWidth) - camera.width / 2,
      Phaser.Math.Clamp(Math.round(cameraTarget.y), halfHeight, location.size.height - halfHeight) - camera.height / 2,
    );
    shadow.setPosition(Math.round(player.x), Math.round(player.y) - 2);
    player.setDepth(this.onCellar ? 855 : player.y + 0.5);
    shadow.setDepth(this.onCellar ? 854.5 : 1);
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
    if (this.swing) {
      if (!equipped) this.finishSwing();
      return;
    }
    setPlayerStick(this.player, equipped && !this.playground);
    if (this.kick) drawKickPose(this, this.kick, this.player, this.direction);
  }

  hitNettle(nettle) {
    const { id } = nettle;
    this.leafBursts.push(createLeafBurst(this, nettle, nettleScale(id)));
    strikeNettle(id);
    const objects = this.cuttableSprites.get(id);
    const zone = this.solidZones.get(id);
    if (isNettleCut(id)) {
      zone.destroy();
      this.solidZones.delete(id);
      objects.sprite.destroy();
      objects.shadow.destroy();
      this.cuttableSprites.delete(id);
      this.wind?.entries.delete(id);
    } else {
      updateNettleArt(nettle, objects);
      this.wind?.addProp(nettle, objects.sprite);
      const bounds = activeSolids(this.location).find((solid) => solid.id === id);
      zone.setSize(bounds.width, bounds.height)
        .setPosition(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      zone.body.updateFromGameObject();
    }
  }

  beginSwing(nettle) {
    this.player.setVelocity(0, 0);
    showPlayerFrame(this.player, this.direction, false, 0);
    this.player.setVisible(false);
    this.swing = { nettle, elapsed: 0, strikes: 0, pose: new BoyPose(this), tool: this.add.graphics() };
    this.ui.showInteraction('');
    drawStickSwing(this.swing, this.player, this.direction, 0);
  }

  finishSwing() {
    this.swing.pose.destroy();
    this.swing.tool.destroy();
    this.swing = null;
    this.player.setVisible(true);
    setPlayerStick(this.player, this.stickEquipped);
  }

  advanceSwing(delta) {
    const swing = this.swing;
    swing.elapsed += delta;
    while (!isNettleCut(swing.nettle.id) && swing.elapsed >= swing.strikes * SWING_DURATION + SWING_IMPACT) {
      this.hitNettle(swing.nettle);
      swing.strikes += 1;
    }
    if (isNettleCut(swing.nettle.id) && swing.elapsed >= swing.strikes * SWING_DURATION) this.finishSwing();
    else drawStickSwing(swing, this.player, this.direction, swing.elapsed % SWING_DURATION);
  }

  beginKick(target) {
    this.player.setVelocity(0, 0);
    showPlayerFrame(this.player, this.direction, false, 0);
    this.player.setVisible(false);
    this.kick = { ...target, elapsed: 0, hit: false, sprite: null };
    this.ui.showInteraction('');
    drawKickPose(this, this.kick, this.player, this.direction);
  }

  advanceKick(delta) {
    const kick = this.kick;
    kick.elapsed += delta;
    if (!kick.hit && kick.elapsed >= KICK_IMPACT) {
      kick.hit = true;
      this.ballMotions.set(kick.prop.id, planBallFlight(this.location, kick.prop, kick.launchDirection));
    }
    if (kick.elapsed >= KICK_DURATION) {
      kick.sprite.destroy();
      this.player.setVisible(true);
      this.kick = null;
    } else {
      drawKickPose(this, kick, this.player, this.direction);
    }
  }

  advanceBalls(delta) {
    for (const [id, flight] of this.ballMotions) {
      const frame = ballFlightFrame(flight, delta);
      const { sprite, shadow, prop } = this.balls.get(id);
      setBallPosition(id, frame);
      sprite.setPosition(Math.round(frame.x - sprite.width / 2), Math.round(frame.y - sprite.height - frame.lift)).setDepth(frame.y);
      shadow.setPosition(Math.round(frame.x), Math.round(frame.y - 2));
      const zone = this.solidZones.get(id);
      zone.setPosition(frame.x, frame.y - prop.footprint[1] / 2);
      zone.body.updateFromGameObject();
      if (frame.done) this.ballMotions.delete(id);
    }
  }

  canBeginAction() {
    return !this.swing && !this.kick && !this.eating && !this.truckRide && !this.playground && !this.transitioning;
  }

  nearbyYardObject() {
    if (this.location.key === 'yard' && !this.onCellar && this.canBeginAction()) {
      return findYardObject(this.location, this.player, this.playerState.looted);
    }
  }

  removeBarsik() {
    this.cats.remove(barsik.id);
    this.solidZones.get(barsik.id)?.destroy();
    this.solidZones.delete(barsik.id);
  }

  inspectYardObject(target) {
    switch (target.kind) {
      case 'cache':
        if (this.ui.addItem(target.item)) {
          this.playerState.looted.add(target.prop.id);
          this.ui.showInteraction('');
          this.ui.say(target.message);
        } else {
          this.ui.showWorldMessage('В рюкзаке нет места.');
        }
        break;
      case 'bench':
        this.beginPlayground(target, BenchRest);
        break;
      case 'bin':
        this.ui.say('Обычная дворовая урна.');
        break;
      case 'manhole':
        this.ui.say('Тяжёлая крышка люка.');
        break;
      case 'chess-talk':
        this.ui.showDialogue([
          { speaker: 'chess', text: target.side < 0
            ? 'Привет, шахматист. Садись напротив, если хочешь сыграть.'
            : 'Есть время на партию? Садись с той стороны. Белые твои.' },
          { speaker: 'boy', text: 'Спасибо, буду знать!' },
        ]);
        break;
      case 'chess':
        this.ui.openChess();
        break;
      case 'penalty':
        this.ui.invitePenalty(() => this.beginPlayground(target, PenaltyShootout));
        break;
    }
  }

  nudgeManhole(prop, distance) {
    const previous = this.manholeMotion;
    if (previous) previous.sprite.x = previous.x;
    const sprite = this.children.getByName(prop.id);
    this.manholeMotion = { sprite, x: sprite.x, distance, elapsed: 0 };
  }

  advanceManhole(delta) {
    const motion = this.manholeMotion;
    if (!motion) return;
    motion.elapsed += delta;
    const progress = Math.min(1, motion.elapsed / 360);
    motion.sprite.x = motion.x + Math.round(Math.sin(progress * Math.PI * 3) * (1 - progress) * motion.distance);
    if (progress === 1) this.manholeMotion = null;
  }

  canBeginEating() {
    return this.canBeginAction();
  }

  canBeatRug(prop) {
    return this.canBeginAction() && this.rug?.target(this.player)?.prop.id === prop.id;
  }

  beginRugBeating(prop) {
    if (this.canBeatRug(prop)) this.beginPlayground({ ...this.rug.target(this.player), tool: 'spade' }, RugBeating);
  }

  beginEating(onComplete) {
    if (!this.canBeginEating()) return false;
    this.heroIdle.reset();
    this.player.setVelocity(0, 0);
    showPlayerFrame(this.player, this.direction, false, 0);
    this.eating = { elapsed: 0, graphics: this.add.graphics(), onComplete };
    this.ui.showInteraction('');
    drawEatingPose(this.eating.graphics, this.player, this.direction, 0);
    return true;
  }

  advanceEating(delta) {
    const action = this.eating;
    action.elapsed += delta;
    if (action.elapsed >= EATING_DURATION) {
      action.graphics.destroy();
      this.eating = null;
      action.onComplete();
    } else {
      drawEatingPose(action.graphics, this.player, this.direction, action.elapsed);
    }
  }

  enterTruck(truck) {
    const exit = { x: this.player.x, y: this.player.y };
    const seat = truckSeat(truck);
    this.player.setVelocity(0, 0);
    this.player.body.reset(seat.x, seat.y);
    this.player.body.enable = false;
    this.player.setVisible(false);
    this.shadow.setVisible(false);
    this.truckRide = { truck, exit, elapsed: 0, graphics: this.add.graphics() };
    drawTruckDriver(this.truckRide);
    this.ui.showInteraction('E · Выйти из грузовика');
    this.syncView();
  }

  leaveTruck() {
    const { exit, graphics } = this.truckRide;
    graphics.destroy();
    this.truckRide = null;
    this.player.body.reset(exit.x, exit.y);
    this.player.body.enable = true;
    this.player.setVisible(true);
    this.shadow.setVisible(true);
    this.direction = 'left';
    showPlayerFrame(this.player, this.direction, false, 0);
    this.gameInput.reset();
    this.ui.showInteraction('');
    this.syncView();
  }

  beginPlayground(target, Action) {
    this.heroIdle.reset();
    this.playgroundExit = { x: this.player.x, y: this.player.y };
    this.player.setVelocity(0, 0);
    this.player.body.enable = false;
    this.player.setVisible(false);
    this.shadow.setVisible(false);
    setPlayerStick(this.player, false);
    this.playground = new Action(this, target, this.playgroundExit);
    this.syncView();
  }

  startDizziness() {
    this.playerState.dizzyRemaining = DIZZINESS_DURATION;
    this.ui.say('что-то меня укачало');
  }

  finishPlayground() {
    this.playground.destroy();
    this.playground = null;
    const { x, y } = this.playgroundExit;
    this.player.body.reset(x, y);
    this.player.body.enable = true;
    this.player.setVisible(true);
    this.shadow.setVisible(true);
    setPlayerStick(this.player, this.stickEquipped);
    showPlayerFrame(this.player, this.direction, false, 0);
    this.gameInput.reset();
    this.ui.showInteraction('');
    this.syncView();
  }

  transitionTo(exit) {
    this.heroIdle.reset();
    this.transitioning = true;
    this.gameInput.reset();
    this.player.setVelocity(0, 0);
    this.ui.showInteraction('');
    if (exit.doorway) {
      this.player.setVisible(false);
      this.shadow.setVisible(false);
      this.doorwayExit = { exit, remaining: 135 };
    } else {
      this.scene.start(exit.target, { spawn: exit.targetSpawn, facing: exit.targetFacing });
    }
  }

  update(time, delta) {
    if (this.paused) return;
    if (this.doorwayExit) {
      this.doorwayExit.remaining -= delta;
      if (this.doorwayExit.remaining <= 0) {
        const { exit } = this.doorwayExit;
        this.doorwayExit = null;
        this.scene.start(exit.target, { spawn: exit.targetSpawn, facing: exit.targetFacing });
      }
      return;
    }
    if (this.transitioning) return;

    advancePullupFatigue(this.pullupFatigue, delta);
    this.playerState.dizzyRemaining = Math.max(0, this.playerState.dizzyRemaining - delta);

    this.leafBursts = this.leafBursts.filter((burst) => advanceLeafBurst(burst, delta));
    this.advanceBalls(delta);
    this.pigeons.advance(this.player, delta, this.cameras.main);
    this.cats.advance(delta);
    this.rug?.advance(delta);
    this.wind?.advance(delta, this.cameras.main);
    this.stairwellLight?.advance(delta);
    this.idleTime += delta;
    if (this.chessPlayer) {
      const breath = this.idleTime % 3600;
      const blink = this.idleTime % 4300 >= 4160;
      const frame = Number(breath >= 1050 && breath < 2450) + 2 * Number(blink);
      if (frame !== this.chessPlayer.frame.name) this.chessPlayer.setFrame(frame);
    }
    if (this.footballBoy) {
      const frame = footballIdleFrame(this.idleTime);
      if (frame !== this.footballBoy.frame.name) this.footballBoy.setFrame(frame);
    }
    this.cellarDoor?.advance(delta);
    this.advanceManhole(delta);
    const action = this.gameInput.takeAction();
    if (this.playground) {
      const input = { ...this.gameInput.movement(), interact: this.gameInput.takeInteraction(), action };
      if (this.playground.advance(delta, input)) this.finishPlayground();
      return;
    }
    if (this.swing) {
      this.gameInput.takeInteraction();
      this.advanceSwing(delta);
      return;
    }
    if (this.kick) {
      this.gameInput.takeInteraction();
      this.advanceKick(delta);
      return;
    }
    if (this.eating) {
      this.gameInput.takeInteraction();
      this.advanceEating(delta);
      return;
    }
    if (this.truckRide) {
      if (this.gameInput.takeInteraction()) this.leaveTruck();
      else {
        this.truckRide.elapsed += delta;
        drawTruckDriver(this.truckRide);
      }
      return;
    }

    const { player, location } = this;
    const { horizontal, vertical } = this.gameInput.movement();
    const moving = horizontal !== 0 || vertical !== 0;
    const velocity = dizzyMovement(getMovement(horizontal, vertical), this.playerState.dizzyRemaining);
    if (location.key === 'yard' && !this.onCellar && canClimbCellar(player, horizontal)) {
      this.onCellar = true;
      player.setVelocity(0, 0);
      player.body.reset(1167, player.y);
      player.body.enable = false;
    }

    if (this.onCellar) {
      const next = walkCellar(player, velocity, delta);
      player.body.reset(next.x, next.y);
      if (next.exited) {
        this.onCellar = false;
        player.body.enable = true;
      }
    } else {
      player.setVelocity(velocity.x, velocity.y);
    }

    if (vertical !== 0) this.direction = vertical < 0 ? 'up' : 'down';
    else if (horizontal !== 0) this.direction = horizontal < 0 ? 'left' : 'right';
    const interacting = this.gameInput.takeInteraction();
    let idleVariant = 0;
    if (moving || interacting) this.heroIdle.reset();
    else idleVariant = this.heroIdle.advance(delta, this.direction, this.stickEquipped);
    showPlayerFrame(player, this.direction, moving, time, idleVariant);

    if (this.onCellar) {
      this.ui.showInteraction('');
      return;
    }

    if (location.stairwell && velocity.y < 0) {
      const walkExit = location.triggers.find((trigger) => canWalkThrough(player, trigger));
      if (walkExit) {
        this.transitionTo(walkExit);
        return;
      }
    }

    const nettle = findNettleTarget(location, player, this.direction, this.stickEquipped);
    const ball = findBallKick(location, player, this.direction, this.ballMotions);
    const truck = findTruckDoor(location, player);
    const cat = location === cellarInterior && this.playerState.barsikRescued ? undefined : findCatTarget(location, player);
    const rescue = cat?.prop.rescue ? cat : null;
    const playground = [
      [findPullupTarget(location, player), Pullups],
      [findArchTarget(location, player), ArchClimber],
      [findSlideTarget(location, player), SlideRide],
      [findSwingTarget(location, player), SwingRide],
      [findCarouselTarget(location, player, this.carouselVisuals), CarouselRide],
      [findGlobeTarget(location, player), GlobeClimber],
      [findLadderTarget(location, player), LadderClimber],
      [findTyreTarget(location, player), TyreWalk],
      [findSandboxTarget(location, player), SandboxPlay],
      [findHopscotchTarget(location, player), Hopscotch],
      [rescue ? null : cat, CatPet],
      [this.rug?.target(player), RugBeating],
    ].find(([target]) => target);
    const object = this.nearbyYardObject();
    const exit = location.triggers.find((trigger) => !trigger.walk
      && (!trigger.requiresOpenCellar || this.cellarDoor?.phase === 'ajar') && canInteract(player, trigger));
    const label = nettle ? 'E · Срубить крапиву' : ball ? 'E · Пнуть мяч'
      : truck ? 'E · Сесть в грузовик' : playground ? playground[0].label
      : object ? `E · ${object.label}` : rescue?.label ?? exit?.label ?? '';
    this.ui.showInteraction(label);
    if (interacting && nettle) {
      this.beginSwing(nettle);
    } else if (interacting && ball) {
      this.beginKick(ball);
    } else if (interacting && truck) {
      this.enterTruck(truck);
    } else if (interacting && playground) {
      const [target, Action] = playground;
      if (Action === Pullups && target.section !== 2 && this.pullupFatigue.rest > 0) this.ui.say('мне надо еще немного отдохнуть...');
      else if (Action === RugBeating && !this.stickEquipped) this.ui.say('мне нужно что-то для выбивания пыли');
      else this.beginPlayground(target, Action);
    } else if (interacting && object) {
      this.inspectYardObject(object);
    } else if (interacting && rescue) {
      this.playerState.barsikRescued = true;
      this.removeBarsik();
      this.ui.showInteraction('');
      this.ui.say('Наконец-то я нашел тебя!');
    } else if (interacting && exit) this.transitionTo(exit);
  }

  snapshot() {
    const cutting = this.swing?.nettle.id;
    return {
      scene: this.location.key,
      stairwellLight: this.stairwellLight?.snapshot(),
      player: { x: this.player.x, y: this.player.y },
      playerTexture: this.player.texture.key,
      playerFrame: this.player.frame.name,
      heroIdle: { ...this.heroIdle.clock, poseVisible: Boolean(this.heroIdle.pose?.head.visible) },
      onCellar: this.onCellar,
      playground: this.playground?.snapshot() ?? null,
      pullupFatigue: { ...this.pullupFatigue },
      dizzyRemaining: this.playerState.dizzyRemaining,
      rug: this.rug?.snapshot() ?? null,
      pigeons: this.pigeons.snapshot(),
      cats: this.cats.snapshot(),
      barsikRescued: this.playerState.barsikRescued,
      loftFrame: this.pigeons.loftFrame,
      chessPlayerFrame: this.chessPlayer?.frame.name,
      footballBoyFrame: this.footballBoy?.frame.name,
      cellarDoor: this.cellarDoor?.snapshot() ?? null,
      facing: this.direction,
      swinging: Boolean(this.swing),
      nettleCutting: cutting ? { id: cutting, ...nettleDamage(cutting), stage: nettleStage(cutting),
        frame: this.wind?.entries.get(cutting)?.sourceFrame, width: this.solidZones.get(cutting)?.body.width,
        pose: this.swing.pose.joints } : null,
      kicking: this.kick ? { heel: this.kick.heel, direction: this.kick.launchDirection, pose: this.kick.sprite.texture.key } : null,
      eating: this.eating ? { direction: this.direction, elapsed: this.eating.elapsed } : null,
      truckRide: this.truckRide ? { id: this.truckRide.truck.id, angle: this.truckRide.steeringAngle } : null,
      playerVisible: this.player.visible,
      playerCollision: this.player.body.enable,
      balls: [...this.balls.values()].map(({ prop }) => ({ id: prop.id, ...getBallPosition(prop), flying: this.ballMotions.has(prop.id) })),
      leafBursts: this.leafBursts.length,
      cutNettles: (this.location.props ?? []).filter((prop) => prop.cuttable && isNettleCut(prop.id)).map(({ id }) => id),
      cutNettlePatches: (this.location.props ?? []).filter((prop) => prop.cuttable && this.children.getByName(`nettle-patch-${prop.id}`)).map(({ id }) => id),
      camera: { x: this.cameras.main.scrollX, y: this.cameras.main.scrollY, rotation: this.cameras.main.rotation,
        zoomX: this.cameras.main.zoomX, zoomY: this.cameras.main.zoomY },
      paused: this.paused,
      occludedTrees: [...this.treeSprites.entries()]
        .filter(([, tree]) => tree.alpha < 1)
        .map(([id]) => id),
    };
  }
}
