// Render articulated limbs around the same pixel-art head used by the walker.
export function pixelLine(graphics, a, b, color, size) {
  const count = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
  graphics.fillStyle(color);
  for (let i = 0; i <= count; i += 1) {
    graphics.fillRect(Math.round(a.x + (b.x - a.x) * i / count - (size - 1) / 2),
      Math.round(a.y + (b.y - a.y) * i / count - (size - 1) / 2), size, size);
  }
}

const DIRECTIONS = { down: 0, left: 4, right: 8, up: 12 };

export const ARM_SEGMENT = 5;

export function elbowForHand(shoulder, hand, side, segmentLength = ARM_SEGMENT) {
  const dx = hand.x - shoulder.x;
  const dy = hand.y - shoulder.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-8) return { x: shoulder.x + side * segmentLength, y: shoulder.y };
  const bend = Math.sqrt(Math.max(0, segmentLength ** 2 - (distance / 2) ** 2));
  return { x: (shoulder.x + hand.x) / 2 - dy / distance * bend * side,
    y: (shoulder.y + hand.y) / 2 + dx / distance * bend * side };
}

export function fixedArms(hip, grips, lean = 0, segmentLength = ARM_SEGMENT) {
  const shoulders = [-1, 1].map((side) => ({ x: hip.x + lean + side * 4, y: hip.y - 6 }));
  const hands = grips.map((grip, i) => {
    const shoulder = shoulders[i];
    const dx = grip.x - shoulder.x;
    const dy = grip.y - shoulder.y;
    const ratio = Math.min(1, segmentLength * 2 / (Math.hypot(dx, dy) || 1));
    return { x: shoulder.x + dx * ratio, y: shoulder.y + dy * ratio };
  });
  const elbows = shoulders.map((shoulder, i) => elbowForHand(shoulder, hands[i], i * 2 - 1, segmentLength));
  return { shoulders, hands, elbows };
}

export class BoyPose {
  constructor(scene) {
    this.graphics = scene.add.graphics();
    this.head = scene.add.image(0, 0, 'hero-walk-empty', 0).setOrigin(0.5, 1);
    this.head.setCrop(0, 0, 28, 11);
  }

  draw({ x, y, depth, facing = 'down', hands, elbows, feet, knees, bend = 0, lean = 0, smile = false, verticalScale = 1, rotation = 0, stick = false }) {
    // Transform around the hips so a seated rider can follow a rotating
    // obstacle without shifting the point where he contacts its seat.
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const transform = (px, py) => ({
      x: x + (px - x) * cos - (py - y) * verticalScale * sin,
      y: y + (px - x) * sin + (py - y) * verticalScale * cos,
    });
    const offset = transform(0, 0);
    const g = this.graphics.clear().setDepth(depth).setScale(1, verticalScale)
      .setRotation(rotation).setPosition(offset.x, offset.y);
    const hip = { x, y };
    const shoulder = { x: x + lean, y: y - 7 + bend };
    const headX = shoulder.x;
    const headY = shoulder.y - 9;
    const head = transform(headX, headY + 24);
    this.head.setFrame(DIRECTIONS[facing]).setPosition(Math.round(head.x), Math.round(head.y))
      .setScale(1, verticalScale).setRotation(rotation).setDepth(depth + 0.01);
    if (smile) {
      this.face ??= this.head.scene.add.graphics();
      const hx = Math.round(headX);
      const hy = Math.round(headY);
      this.face.clear().setDepth(depth + 0.02).setScale(1, verticalScale)
        .setRotation(rotation).setPosition(offset.x, offset.y);
      this.face.fillStyle(0xdba67d).fillRect(hx - 3, hy + 8, 6, 2);
      this.face.fillStyle(0x684338).fillRect(hx - 3, hy + 8, 2, 1).fillRect(hx + 1, hy + 8, 2, 1);
      this.face.fillRect(hx - 1, hy + 10, 3, 1);
    } else {
      this.face?.clear();
    }
    for (const [i, side] of [-1, 1].entries()) {
      const leg = { x: hip.x + side * 2, y: hip.y + 1 };
      const foot = feet?.[i] ?? { x: leg.x, y: hip.y + 6 };
      if (knees) {
        pixelLine(g, leg, knees[i], 0x514037, 3);
        pixelLine(g, knees[i], foot, 0x514037, 3);
        pixelLine(g, knees[i], { x: foot.x, y: foot.y - 1 }, 0xd1a07a, 1);
      } else {
        pixelLine(g, leg, foot, 0x514037, 3);
        pixelLine(g, leg, { x: foot.x, y: foot.y - 1 }, 0xd1a07a, 1);
      }
      g.fillStyle(0x553d30).fillRect(Math.round(foot.x - 1), Math.round(foot.y - 2), 3, 3);
      g.fillStyle(0x966f50).fillRect(Math.round(foot.x - 1), Math.round(foot.y - 2), 3, 1);
    }
    pixelLine(g, shoulder, hip, 0x7d443a, 7);
    pixelLine(g, { x: shoulder.x - 2, y: shoulder.y }, { x: hip.x - 2, y: hip.y - 2 }, 0xc07c62, 2);
    g.fillStyle(0x4f687a).fillRect(Math.round(x - 3), Math.round(y - 1), 7, 4);
    for (const [i, side] of [-1, 1].entries()) {
      const arm = { x: shoulder.x + side * 4, y: shoulder.y + 1 };
      const hand = hands?.[i] ?? { x: arm.x + side, y: hip.y + 1 };
      const elbow = elbows?.[i] ?? { x: (arm.x + hand.x) / 2 + side * (hand.y < arm.y ? 1.5 : 0.5), y: (arm.y + hand.y) / 2 };
      pixelLine(g, arm, elbow, 0x895747, 3);
      pixelLine(g, elbow, hand, 0xe0ac82, 2);
      g.fillStyle(0xe4b288).fillRect(Math.round(hand.x - 1), Math.round(hand.y - 1), 2, 2);
      const rightHand = facing === 'down' || facing === 'left' ? 0 : 1;
      if (stick && i === rightHand) {
        const tip = { x: hand.x + side * 12, y: hand.y - 5 };
        pixelLine(g, hand, tip, 0x493321, 3);
        pixelLine(g, hand, tip, 0xb48b58, 1);
        g.fillStyle(0xe4b288).fillRect(Math.round(hand.x - 1), Math.round(hand.y - 1), 2, 2);
      }
    }
  }

  setVisible(visible) {
    this.graphics.setVisible(visible);
    this.head.setVisible(visible);
    this.face?.setVisible(visible);
  }

  destroy() {
    this.graphics.destroy();
    this.head.destroy();
    this.face?.destroy();
  }
}
