import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceSwingMotion, createSwingMotion, DIZZINESS_DURATION, dizzyCameraRoll, dizzyMovement, swingProjection } from '../src/world/swing-motion.js';

const motion = createSwingMotion;

test('the swing stays at rest without key pressure and loses energy while coasting', () => {
  const rest = motion();
  for (let i = 0; i < 600; i++) advanceSwingMotion(rest, 0, 1000 / 60);
  assert.deepEqual(rest, motion());
  for (let i = 0; i < 60; i++) advanceSwingMotion(rest, 1, 1000 / 60);
  assert.ok(rest.angle > 0.1);
  const energy = (s) => 0.5 * s.velocity ** 2 + 5.5 * (1 - Math.cos(s.angle));
  const before = energy(rest);
  for (let i = 0; i < 300; i++) advanceSwingMotion(rest, 0, 1000 / 60);
  assert.ok(energy(rest) < before * 0.5);
});

test('coordinated pumping can perform a full rotation and the rider turns upside down', () => {
  const state = motion();
  for (let i = 0; i < 1200; i++) advanceSwingMotion(state, Math.sign(state.velocity) || 1, 1000 / 120);
  assert.ok(Math.abs(state.angle) < 2 * Math.PI);
  for (let i = 0; i < 600; i++) advanceSwingMotion(state, Math.sign(state.velocity) || 1, 1000 / 120);
  assert.ok(Math.abs(state.angle) > 2 * Math.PI);
  assert.ok(Math.abs(swingProjection(Math.PI).rotation) > Math.PI - 0.01);
  assert.ok(Math.abs(swingProjection(0).rotation) < 1e-8);
  const forward = swingProjection(Math.PI / 2);
  const backward = swingProjection(-Math.PI / 2);
  assert.ok(forward.x > 15 && backward.x < -15);
  assert.ok(forward.y > 0 && backward.y < 0);
  for (let i = 0; i <= 360; i++) assert.ok(swingProjection(i * Math.PI / 180).scale > 0.4);
});

test('five consecutive rotations are possible, and dizziness preserves walking speed', () => {
  const state = motion();
  for (let i = 0; i < 3600 && state.turns < 5; i++) advanceSwingMotion(state, Math.sign(state.velocity) || 1, 1000 / 120);
  assert.equal(state.turns, 5);
  for (const velocity of [{ x: 60, y: 0 }, { x: 0, y: -60 }, { x: 40, y: 40 }]) {
    const skewed = dizzyMovement(velocity, 14_700);
    assert.notDeepEqual(skewed, velocity);
    assert.ok(Math.abs(Math.hypot(skewed.x, skewed.y) - Math.hypot(velocity.x, velocity.y)) < 1e-8);
    assert.deepEqual(dizzyMovement(velocity, 0), velocity);
  }
});

test('dizziness doubles the lateral sway and rolls the camera in both directions', () => {
  for (const direction of [-1, 1]) {
    const phase = direction === 1 ? Math.PI / 2 : 3 * Math.PI / 2;
    const remaining = DIZZINESS_DURATION - phase * 220;
    const skewed = dizzyMovement({ x: 60, y: 0 }, remaining);
    assert.ok(Math.abs(Math.atan2(skewed.y, skewed.x) - direction * 0.38) < 1e-8);
    assert.ok(Math.abs(dizzyCameraRoll(remaining) - direction * Math.PI / 60) < 1e-8);
  }
  assert.equal(dizzyCameraRoll(DIZZINESS_DURATION), 0);
  assert.equal(dizzyCameraRoll(0), 0);
});
