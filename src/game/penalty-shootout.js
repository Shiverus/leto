import { advancePenalty, createPenaltyMatch, penaltyAim, penaltyAimX, penaltyArena, penaltyBallFrame,
  penaltyPower, penaltyPhaseDuration, PENALTY_SHOTS, PENALTY_TIME } from '../world/penalty.js';
import { dizzyCameraRoll } from '../world/swing-motion.js';

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const END_LINES = {
  win: 'Вот это удары! Ещё как-нибудь сыграем?',
  loss: 'Сегодня у меня получилось лучше. Сыграем ещё?',
  draw: 'Поровну. Может, в следующий раз определим победителя?',
};

export class PenaltyShootout {
  constructor(scene, target) {
    this.scene = scene;
    const cellar = scene.location.props.find(({ id }) => id === 'cellar');
    const camera = scene.cameras.main;
    this.arena = penaltyArena(cellar, camera.height);
    this.match = createPenaltyMatch(this.arena, !scene.playerState.cellarUnlocked);
    this.originalView = {
      x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2,
      zoom: camera.zoom, rotation: camera.rotation,
    };
    const ordinaryBall = scene.balls.get('cellar-ball');
    this.hidden = [scene.children.getByName(target.prop.id), ordinaryBall.sprite, ordinaryBall.shadow]
      .map((object) => ({ object, visible: object.visible }));
    for (const { object } of this.hidden) object.setVisible(false);
    this.ball = scene.add.image(0, 0, 'yard-ball').setDepth(cellar.y + 3);
    this.shadow = scene.add.ellipse(0, 0, 12, 4, 0x34382c, 0.3).setDepth(0.5);
    this.guide = scene.add.graphics().setDepth(cellar.y + 2);
    scene.ui.clearWorldMessage();
    scene.ui.showInteraction('');
    this.draw();
  }

  get cameraView() {
    const { phase, elapsed, shot } = this.match;
    let blend = 1;
    if (phase === 'intro') blend = smooth(elapsed / PENALTY_TIME.intro);
    if (phase === 'outro') blend = 1 - smooth(elapsed / PENALTY_TIME.outro);
    const from = this.originalView;
    const goal = this.arena.camera;
    if (shot?.overflight) {
      const t = elapsed / penaltyPhaseDuration(this.match);
      const wide = phase === 'returning' ? 1 - smooth(Math.min(1, t / 0.88)) : smooth(Math.min(1, t / 0.52));
      // Widen the frame to keep the ball visible as it travels high over the roof.
      return { x: lerp(goal.x, shot.x, wide), y: lerp(goal.y, (shot.y + this.arena.start.y) / 2, wide),
        zoom: lerp(goal.zoom, 1.14, wide), rotation: 0 };
    }
    const originalRoll = phase === 'outro' ? dizzyCameraRoll(this.scene.playerState.dizzyRemaining) : from.rotation;
    return {
      x: lerp(from.x, goal.x, blend), y: lerp(from.y, goal.y, blend),
      zoom: lerp(from.zoom, goal.zoom, blend),
      rotation: originalRoll * (1 - blend),
    };
  }

  get outcome() {
    const { hero, rival } = this.match.score;
    return hero > rival ? 'win' : hero < rival ? 'loss' : 'draw';
  }

  draw() {
    const { phase, elapsed, shot } = this.match;
    const ball = penaltyBallFrame(this.match);
    this.ball.setPosition(Math.round(ball.x), Math.round(ball.y)).setScale(ball.scale).setAlpha(ball.alpha);
    this.shadow.setPosition(Math.round(ball.x), Math.round(ball.ground)).setScale(ball.scale).setAlpha(ball.alpha);
    const g = this.guide.clear();
    if (phase === 'aim' || phase === 'power') {
      const direction = phase === 'aim' ? penaltyAim(elapsed) : this.match.aim;
      const centerX = this.arena.camera.x;
      const reach = this.scene.cameras.main.width / (2 * this.arena.camera.zoom) - 3;
      const x = Math.round(Math.max(centerX - reach, Math.min(centerX + reach, penaltyAimX(this.arena, direction))));
      const y = this.arena.top + 6;
      g.fillStyle(0x503b27).fillTriangle(x - 2.5, y - 1, x + 2.5, y - 1, x, y + 3.5);
      g.fillStyle(0xffdb80).fillTriangle(x - 1.9, y - 0.5, x + 1.9, y - 0.5, x, y + 2.7);
    } else if (phase === 'returning' && shot.sector) {
      const { left, top, right, bottom } = shot.sector;
      g.fillStyle(0xffd989, 0.2).fillRect(left, top, right - left, bottom - top);
      g.lineStyle(1, 0xffdb80).strokeRect(left, top, right - left, bottom - top);
    }
    this.scene.ui.penaltyFrame(this.snapshot());
  }

  advance(delta, input) {
    const phase = this.match.phase;
    if (!advancePenalty(this.match, delta, input.interact)) {
      if (phase === 'flight' && this.match.phase === 'returning' && this.match.shot.hitLock) {
        this.scene.cellarDoor.breakLock();
      }
      this.draw();
      return false;
    }
    this.scene.ui.showWorldMessage([
      { speaker: 'football', text: END_LINES[this.outcome] },
      { speaker: 'boy', text: 'Договорились!' },
    ]);
    return true;
  }

  snapshot() {
    const { phase, side, elapsed, shots, score, aim } = this.match;
    const finished = shots.length - Number(phase === 'returning');
    const attempt = Math.min(PENALTY_SHOTS, Math.floor(finished / 2) + 1);
    return {
      kind: 'penalty', phase, side, attempt, score: { ...score }, shots: [...shots], outcome: this.outcome,
      aim: phase === 'aim' ? penaltyAim(elapsed) : aim,
      power: phase === 'power' ? penaltyPower(elapsed) : null,
      shot: this.match.shot && { x: this.match.shot.x, y: this.match.shot.y, overflight: this.match.shot.overflight,
        hitLock: this.match.shot.hitLock },
      ball: penaltyBallFrame(this.match), playersHidden: !this.scene.player.visible && !this.hidden[0].object.visible,
    };
  }

  destroy() {
    this.ball.destroy();
    this.shadow.destroy();
    this.guide.destroy();
    for (const { object, visible } of this.hidden) object.setVisible(visible);
    this.scene.ui.penaltyFrame(null);
  }
}
