import Phaser from 'phaser';
import './style.css';
import { createGameInput } from './game/input.js';
import { LocationScene } from './game/location-scene.js';
import { locations, VIEW } from './world/locations.js';
import { createPlatform } from './platform/yandex.js';

const shell = document.querySelector('#game-shell');
const loading = document.querySelector('#loading');
const interaction = document.querySelector('#interaction');
const controls = document.querySelector('#controls');
const openControls = document.querySelector('#controls-open');
const pauseReasons = new Set();
let currentScene;
let ready = false;
let promptText = '';
const gameInput = createGameInput(() => ready && pauseReasons.size === 0);

const platform = createPlatform({
  enabled: import.meta.env.MODE === 'yandex',
  onPauseChange: (paused) => setPauseReason('platform', paused),
});

function showInteraction(label) {
  if (label === promptText) return;
  promptText = label;
  interaction.textContent = label;
  interaction.hidden = !label || pauseReasons.size > 0;
}

function setPauseReason(reason, paused) {
  if (paused) {
    pauseReasons.add(reason);
    gameInput.reset();
  } else {
    pauseReasons.delete(reason);
  }
  syncPause();
}

function syncPause() {
  const paused = pauseReasons.size > 0;
  if (currentScene && currentScene.paused !== paused) currentScene.setPause(paused);
  interaction.hidden = paused || !promptText;
  platform.setActive(ready && !paused);
}

function locationReady(scene) {
  currentScene = scene;
  shell.dataset.scene = scene.location.key;
  syncPause();

  if (!ready) {
    requestAnimationFrame(() => {
      ready = true;
      shell.dataset.ready = 'true';
      loading.hidden = true;
      platform.ready();
      syncPause();
    });
  }
}

function syncVisibility() {
  setPauseReason('hidden', document.hidden);
}

function showControls() {
  controls.showModal();
  setPauseReason('controls', true);
}

openControls.addEventListener('click', showControls);
controls.addEventListener('close', () => setPauseReason('controls', false));
document.addEventListener('visibilitychange', syncVisibility);
document.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && !controls.open && !event.repeat) {
    event.preventDefault();
    showControls();
  }
});
syncVisibility();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#29332b',
  input: { keyboard: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
  scene: locations.map((location) => new LocationScene(location, gameInput, { showInteraction, locationReady })),
});

if (import.meta.env.DEV && new URLSearchParams(location.search).has('debug')) {
  window.__LETO_DEBUG__ = { snapshot: () => currentScene?.snapshot() };
}
