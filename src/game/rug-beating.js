import { BoyPose, pixelLine } from './boy-pose.js';
import { RUG_TOOLS, rugReactionInterval } from '../world/rug.js';

const APPROACH = 300;
const STRIKE = 590;
const IMPACT = 330;
const RETURN = 420;
const DUST_LIFE = 620;
const REACTION_TIME = { sneeze: 860, cough: 1000 };

const lerp = (from, to, t) => from + (to - from) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function swingFrame(elapsed) {
  if (elapsed < 175) {
    const t = smooth(elapsed / 175);
    return { angle: lerp(-0.32, 0.72, t), drive: -0.23 * t };
  }
  if (elapsed < IMPACT) {
    const t = smooth((elapsed - 175) / (IMPACT - 175));
    return { angle: lerp(0.72, -1.65, t), drive: lerp(-0.23, 1, t) };
  }
  const t = smooth((elapsed - IMPACT) / (STRIKE - IMPACT));
  return { angle: lerp(-1.65, -0.32, t), drive: 1 - t };
}

function drawTool(graphics, hand, angle, tool) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const point = (length, sideways = 0) => ({
    x: Math.round(hand.x + dx * length - dy * sideways),
    y: Math.round(hand.y + dy * length + dx * sideways),
  });
  if (tool === 'stick') {
    pixelLine(graphics, point(-2), point(15), 0x493321, 3);
    pixelLine(graphics, hand, point(15), 0xb48b58, 1);
    pixelLine(graphics, point(11), point(15, 3), 0x805e3b, 2);
    return;
  }
  pixelLine(graphics, point(-5), point(20), 0x5a4631, 3);
  pixelLine(graphics, point(-5, -1), point(20, -1), 0xd2ac70, 1);
  graphics.fillStyle(0x2c3133).fillPoints([
    point(17, -4), point(23, -4), point(28, 0), point(23, 4), point(17, 4),
  ], true);
  graphics.fillStyle(0x676864).fillPoints([
    point(18, -3), point(22, -3), point(26, 0), point(22, 3), point(18, 3),
  ], true);
  pixelLine(graphics, point(18), point(24), 0x353b3e, 2);
}

function reactionPulse(time, from, duration) {
  const t = Math.max(0, Math.min(1, (time - from) / duration));
  return Math.sin(Math.PI * t) * (1 - t * 0.35);
}

export class RugBeating {
  constructor(scene, target, exit) {
    this.scene = scene;
    this.target = target;
    this.exit = exit;
    this.feet = { ...exit };
    this.tool = target.tool ?? 'stick';
    this.pose = new BoyPose(scene);
    this.toolArt = scene.add.graphics();
    this.breathArt = scene.add.graphics();
    this.dust = scene.add.image(0, 0, `yard-rug-dust-${this.tool}`).setDepth(target.prop.y + 0.3).setVisible(false);
    this.flecks = scene.add.graphics().setDepth(target.prop.y + 0.35);
    this.dustAge = DUST_LIFE;
    this.phase = 'approach';
    this.elapsed = 0;
    this.hits = 0;
    this.hitThisSwing = false;
    this.nextReaction = rugReactionInterval(this.tool);
    this.draw();
    scene.ui.clearWorldMessage();
    this.showProgress();
  }

  showProgress() {
    this.scene.ui.showInteraction(`E · Перестать выбивать · ${this.scene.rug.cleanlinessLabel}`);
  }

  startReturn() {
    this.returnFrom = { ...this.feet };
    this.phase = 'return';
    this.elapsed = 0;
    this.scene.ui.showInteraction('');
  }

  advance(delta, input) {
    this.elapsed += delta;
    this.dustAge += delta;
    if (input.interact && this.phase !== 'return') this.startReturn();
    if (this.phase === 'approach' && this.elapsed >= APPROACH) {
      this.phase = 'beat';
      this.elapsed -= APPROACH;
    }
    if (this.phase === 'beat') {
      if (!this.hitThisSwing && this.elapsed >= IMPACT) {
        this.hitThisSwing = true;
        this.hits += 1;
        this.scene.rug.hit(this.tool);
        this.showProgress();
        this.dustAge = 0;
      }
      if (this.elapsed >= STRIKE) {
        if (this.scene.rug.clean) {
          this.startReturn();
        } else {
          this.elapsed -= STRIKE;
          this.hitThisSwing = false;
          if (this.hits === this.nextReaction) {
            this.phase = Math.random() < 0.5 ? 'sneeze' : 'cough';
            this.nextReaction = this.hits + rugReactionInterval(this.tool);
          }
        }
      }
    }
    const reactionTime = REACTION_TIME[this.phase];
    if (reactionTime && this.elapsed >= reactionTime) {
      this.phase = 'beat';
      this.elapsed -= reactionTime;
    }
    if (this.phase === 'return' && this.elapsed >= RETURN) {
      this.scene.ui.say(this.scene.rug.clean
        ? 'кажется, теперь ковер чистый'
        : 'кажется, он всё ещё пыльный...');
      return true;
    }
    this.draw();
    return false;
  }

  drawDust() {
    this.flecks.clear();
    if (this.dustAge >= DUST_LIFE) {
      this.dust.setVisible(false);
      return;
    }
    const { prop, stance } = this.target;
    const t = this.dustAge / DUST_LIFE;
    const expansion = 1 - (1 - t) ** 4;
    const alpha = RUG_TOOLS[this.tool].opacity * Math.min(1, 1.9 * (1 - t));
    this.dust.setVisible(true).setAlpha(alpha)
      .setPosition(Math.round(lerp(stance.x, prop.x, expansion)), Math.round(lerp(prop.y - 20, prop.y - 36, expansion)))
      .setScale(lerp(0.35, 1.08, expansion), lerp(0.26, 1, expansion));
    const color = this.tool === 'spade' ? 0x474846 : 0x6c6960;
    this.flecks.fillStyle(color, alpha * (1 - t * 0.6));
    for (let i = 0; i < 18; i += 1) {
      const angle = i * 2.39996 + this.hits * 0.7;
      const x = this.dust.x + Math.cos(angle) * (24 + i % 5 * 6) * expansion;
      const y = this.dust.y + Math.sin(angle) * (18 + i % 3 * 6) * expansion + 7 * t * t;
      this.flecks.fillRect(Math.round(x), Math.round(y), i % 3 === 0 ? 2 : 1, 1);
    }
  }

  draw() {
    const { stance } = this.target;
    let x = stance.x;
    let footY = stance.y;
    let step = 0;
    if (this.phase === 'approach' || this.phase === 'return') {
      const leaving = this.phase === 'return';
      const progress = smooth(Math.min(1, this.elapsed / (leaving ? RETURN : APPROACH)));
      const from = leaving ? this.returnFrom : this.exit;
      const to = leaving ? this.exit : stance;
      x = lerp(from.x, to.x, progress);
      footY = lerp(from.y, to.y, progress);
      step = Math.sin(progress * Math.PI * 2) * 2;
    }
    const breathing = REACTION_TIME[this.phase] !== undefined;
    let flinch = 0;
    if (this.phase === 'sneeze') flinch = reactionPulse(this.elapsed, 375, 430);
    if (this.phase === 'cough') {
      flinch = reactionPulse(this.elapsed, 145, 300) + reactionPulse(this.elapsed, 490, 380);
    }
    const { angle, drive } = this.phase === 'beat' ? swingFrame(this.elapsed) : { angle: 0.58, drive: 0 };
    const y = footY - 6 + drive + flinch * 3;
    const lean = drive + flinch * 3;
    let toolGrip = { x: x + 5 - drive * 2, y: y - 4 - drive * 7 };
    let freeGrip = { x: x - 5, y: y + 1 };
    if (breathing) freeGrip = { x: x + 2 + lean, y: y - 11 };
    else if (this.tool === 'spade') {
      const dx = Math.cos(angle) * 2;
      const dy = Math.sin(angle) * 2;
      const center = { x: x + lean + 1.25, y: y - 4 - drive * 5 };
      toolGrip = { x: center.x + dx, y: center.y + dy };
      freeGrip = { x: center.x - dx, y: center.y - dy };
    }
    const depth = footY + 0.5;
    const facing = breathing ? 'right' : this.phase === 'return' ? 'down' : 'up';
    const feet = [{ x: x - 2, y: footY - Math.max(0, step) }, { x: x + 2, y: footY + Math.min(0, step) }];
    const rig = this.pose.draw({ x, y, depth, facing, lean, feet, hands: [freeGrip, toolGrip] });
    this.toolArt.clear().setDepth(depth - 0.1);
    drawTool(this.toolArt, rig.hands[1], angle, this.tool);
    this.breathArt.clear().setDepth(depth + 0.1);
    if (flinch > 0) {
      const spread = this.phase === 'sneeze' ? 10 : 5;
      const px = Math.round(x + lean + 6 + flinch * spread);
      const py = Math.round(y - 10 - flinch * 2);
      this.breathArt.fillStyle(0xf3e2c8, flinch * 0.8)
        .fillRect(px, py, 3, 1).fillRect(px + 4, py - 2, 2, 1).fillRect(px + 4, py + 2, 1, 1);
    }
    this.feet = { x, y: footY };
    this.scene.player.body.reset(x, footY);
    this.drawDust();
  }

  snapshot() {
    return { kind: 'rug-beating', tool: this.tool, phase: this.phase, hits: this.hits,
      dust: this.dust.visible ? { alpha: this.dust.alpha, width: this.dust.displayWidth } : null };
  }

  destroy() {
    this.pose.destroy();
    this.toolArt.destroy();
    this.breathArt.destroy();
    this.dust.destroy();
    this.flecks.destroy();
  }
}
