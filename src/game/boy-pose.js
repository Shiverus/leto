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
const SIDES = [-1, 1];
const TORSO_LENGTH = 7;

// Match the 24 px walking frames: six pixels from shoulder to wrist,
// five from the lower edge of the shorts to the shoe.
export const ARM_SEGMENT = 3;
export const LEG_SEGMENT = 2.5;

function torsoTop({ x, y }, lean) {
  const offset = Math.max(-TORSO_LENGTH, Math.min(TORSO_LENGTH, lean));
  return { x: x + offset, y: y - Math.sqrt(TORSO_LENGTH ** 2 - offset ** 2) };
}

export function fixedLimb(root, target, length, side) {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-8) {
    return { joint: { x: root.x + side * length, y: root.y }, end: root };
  }
  const ux = dx / distance;
  const uy = dy / distance;
  const reach = Math.min(distance, 2 * length);
  const half = reach / 2;
  const bend = side * Math.sqrt(length ** 2 - half ** 2);
  return {
    joint: { x: root.x + ux * half - uy * bend, y: root.y + uy * half + ux * bend },
    end: { x: root.x + ux * reach, y: root.y + uy * reach },
  };
}

export function fixedArms(hip, grips, lean = 0) {
  const top = torsoTop(hip, lean);
  const shoulders = SIDES.map((side) => ({ x: top.x + side * 4, y: top.y + 1 }));
  const arms = shoulders.map((shoulder, i) => {
    const side = SIDES[i];
    const target = grips?.[i] ?? { x: shoulder.x + side, y: hip.y };
    return fixedLimb(shoulder, target, ARM_SEGMENT, side);
  });
  return { shoulders, hands: arms.map(({ end }) => end), elbows: arms.map(({ joint }) => joint) };
}

export function boyPoseJoints({ x, y, facing = 'down', lean = 0, hands, feet, knees }) {
  const hip = { x, y };
  const hips = SIDES.map((side) => ({ x: x + side * 2, y: y + 1 }));
  const legs = hips.map((root, i) => {
    const foot = feet?.[i] ?? { x: root.x, y: y + 6 };
    const knee = knees?.[i];
    const turn = knee ? (foot.x - root.x) * (knee.y - root.y) - (foot.y - root.y) * (knee.x - root.x) : 0;
    const side = facing === 'right' ? -1 : facing === 'left' ? 1 : -SIDES[i];
    return fixedLimb(root, foot, LEG_SEGMENT, Math.sign(turn) || side);
  });
  return {
    hip, hips, shoulder: torsoTop(hip, lean), ...fixedArms(hip, hands, lean),
    feet: legs.map(({ end }) => end), knees: legs.map(({ joint }) => joint),
  };
}

function shade(color, tint) {
  const channel = (shift) => Math.round(((color >> shift) & 255) * ((tint >> shift) & 255) / 255);
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

export class BoyPose {
  constructor(scene, tint = 0xffffff) {
    this.graphics = scene.add.graphics();
    this.head = scene.add.image(0, 0, 'hero-walk-empty', 0).setOrigin(0.5, 1).setTint(tint);
    this.head.setCrop(0, 0, 28, 11);
    this.ink = tint === 0xffffff ? (color) => color : (color) => shade(color, tint);
  }

  draw(frame) {
    const { x, y, depth, facing = 'down', smile = false, yawn = false, rotation = 0, stick = false } = frame;
    const ink = this.ink;
    const rig = boyPoseJoints(frame);
    this.joints = rig;
    const { shoulder, hip, shoulders, hands, elbows, hips, feet, knees } = rig;
    // Rotate the whole figure around its contact point with the seat.
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const transform = (px, py) => ({
      x: x + (px - x) * cos - (py - y) * sin,
      y: y + (px - x) * sin + (py - y) * cos,
    });
    const offset = transform(0, 0);
    const g = this.graphics.clear().setDepth(depth)
      .setRotation(rotation).setPosition(offset.x, offset.y);
    const headX = shoulder.x;
    const headY = shoulder.y - 9;
    const head = transform(headX, headY + 24);
    this.head.setFrame(DIRECTIONS[facing]).setPosition(Math.round(head.x), Math.round(head.y))
      .setRotation(rotation).setDepth(depth + 0.01);
    if (smile || yawn) {
      this.face ??= this.head.scene.add.graphics();
      const hx = Math.round(headX);
      const hy = Math.round(headY);
      this.face.clear().setDepth(depth + 0.02)
        .setRotation(rotation).setPosition(offset.x, offset.y);
      this.face.fillStyle(ink(0xdba67d)).fillRect(hx - 3, hy + 8, 6, 2);
      this.face.fillStyle(ink(0x684338)).fillRect(hx - 3, hy + 8, 2, 1).fillRect(hx + 1, hy + 8, 2, 1);
      if (yawn) this.face.fillRect(hx - 1, hy + 9, 2, 2);
      else this.face.fillRect(hx - 1, hy + 10, 3, 1);
    } else {
      this.face?.clear();
    }
    for (const [i, foot] of feet.entries()) {
      pixelLine(g, hips[i], knees[i], ink(0x514037), 3);
      pixelLine(g, knees[i], foot, ink(0x514037), 3);
      pixelLine(g, knees[i], { x: foot.x, y: foot.y - 1 }, ink(0xd1a07a), 1);
      g.fillStyle(ink(0x553d30)).fillRect(Math.round(foot.x - 1), Math.round(foot.y - 2), 3, 3);
      g.fillStyle(ink(0x966f50)).fillRect(Math.round(foot.x - 1), Math.round(foot.y - 2), 3, 1);
    }
    pixelLine(g, shoulder, hip, ink(0x7d443a), 7);
    pixelLine(g, { x: shoulder.x - 2, y: shoulder.y }, { x: hip.x - 2, y: hip.y - 2 }, ink(0xc07c62), 2);
    g.fillStyle(ink(0x4f687a)).fillRect(Math.round(x - 3), Math.round(y - 1), 7, 4);
    for (const [i, hand] of hands.entries()) {
      const elbow = elbows[i];
      pixelLine(g, shoulders[i], elbow, ink(0x895747), 3);
      pixelLine(g, elbow, hand, ink(0xe0ac82), 2);
      g.fillStyle(ink(0xe4b288)).fillRect(Math.round(hand.x - 1), Math.round(hand.y - 1), 2, 2);
      const rightHand = facing === 'down' || facing === 'left' ? 0 : 1;
      if (stick && i === rightHand) {
        const tip = { x: hand.x + SIDES[i] * 12, y: hand.y - 5 };
        pixelLine(g, hand, tip, ink(0x493321), 3);
        pixelLine(g, hand, tip, ink(0xb48b58), 1);
        g.fillStyle(ink(0xe4b288)).fillRect(Math.round(hand.x - 1), Math.round(hand.y - 1), 2, 2);
      }
    }
    return rig;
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
