import { cellarLockBox } from '../world/cellar.js';

const FALL = 510;
const FINISH = 1050;

export class CellarDoor {
  constructor(scene, prop) {
    this.scene = scene;
    this.prop = prop;
    this.sprite = scene.children.getByName(prop.id);
    const bounds = cellarLockBox(prop);
    this.start = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
    this.end = { x: this.start.x + 2, y: prop.y - 6 };
    this.elapsed = 0;
    this.phase = 'locked';
    if (scene.playerState.cellarUnlocked) {
      this.makeLock(1);
      this.finish();
    }
  }

  makeLock(frame) {
    this.lock = this.scene.add.image(this.start.x, this.start.y, 'yard-cellar-lock', frame)
      .setDepth(this.prop.y + 1);
  }

  breakLock() {
    if (this.phase !== 'locked') return;
    this.scene.playerState.cellarUnlocked = true;
    this.phase = 'falling';
    this.sprite.setTexture('yard-cellar-opening', 0);
    this.makeLock(0);
  }

  advance(delta) {
    if (this.phase === 'locked' || this.phase === 'ajar') return;
    this.elapsed += delta;
    if (this.phase === 'falling') {
      const t = Math.min(1, this.elapsed / FALL);
      this.lock.setPosition(this.start.x + t * 2, this.start.y + (this.end.y - this.start.y) * t * t)
        .setAngle(t * 128);
      if (t === 1) {
        this.phase = 'opening';
        this.landLock();
      }
    }
    if (this.elapsed >= FINISH) this.finish();
    else {
      const frame = this.elapsed >= 800 ? 2 : this.elapsed >= 590 ? 1 : 0;
      if (this.sprite.frame.name !== frame) this.sprite.setFrame(frame);
    }
  }

  landLock() {
    this.lock.setFrame(1).setAngle(0).setPosition(this.end.x, this.end.y);
  }

  finish() {
    this.sprite.setTexture('yard-cellar-opening', 3);
    this.landLock();
    this.phase = 'ajar';
  }

  snapshot() {
    return { phase: this.phase, frame: this.phase === 'locked' ? null : this.sprite.frame.name,
      lock: this.lock ? { y: this.lock.y, frame: this.lock.frame.name } : null };
  }
}
