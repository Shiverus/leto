import Phaser from 'phaser';
import './style.css';
import './chess.css';
import './penalty.css';
import { createGameInput } from './game/input.js';
import { createChessPanel } from './game/chess-panel.js';
import { renderDialogue } from './game/dialogue.js';
import { createInventory } from './game/inventory.js';
import { createInventoryState } from './game/items.js';
import { createPenaltyPanel } from './game/penalty-panel.js';
import { resolveItemAction } from './game/item-actions.js';
import { LocationScene } from './game/location-scene.js';
import { locations, VIEW } from './world/locations.js';
import { createPlatform } from './platform/yandex.js';
import { createPullupFatigue } from './world/pullup-motion.js';
import { objectItemUse } from './world/yard-objects.js';

const shell = document.querySelector('#game-shell');
const loading = document.querySelector('#loading');
const interaction = document.querySelector('#interaction');
const worldMessage = document.querySelector('#world-message');
const controls = document.querySelector('#controls');
const openControls = document.querySelector('#controls-open');
const openInventory = document.querySelector('#inventory-open');
const pauseReasons = new Set();
let currentScene;
let ready = false;
let promptText = '';
let messageTimer;
const gameInput = createGameInput(() => ready && pauseReasons.size === 0);
// Initial items for the playable prototype; equipment is empty on every new game.
const inventoryState = createInventoryState(['stick', 'shovel', 'sandwich', 'spade']);
const playerState = { pullupFatigue: createPullupFatigue(), dizzyRemaining: 0, rug: { spadeHits: 0 }, looted: new Set(), cellarUnlocked: false };
const endOfChess = {
  win: 'Ловко ты меня обыграл!',
  loss: 'Не беда, в другой раз отыграешься.',
  draw: 'Ничья. Хорошая партия.',
};
const chess = createChessPanel({
  onOpenChange(open) {
    if (open) clearWorldMessage();
    setPauseReason('chess', open);
  },
  onResult(outcome) {
    showWorldMessage([
      { speaker: 'chess', text: endOfChess[outcome] },
      { speaker: 'boy', text: 'Спасибо за партию!' },
    ]);
  },
});
const penalties = createPenaltyPanel({
  onInviteChange: (open) => setPauseReason('penalty-invite', open),
  onDecline: () => say('Может, в другой раз.'),
  onShoot: gameInput.triggerInteraction,
});
const inventory = createInventory({
  state: inventoryState,
  onOpenChange: (open) => setPauseReason('inventory', open),
  canAct: () => ready && !pauseReasons.has('platform') && !document.hidden,
  onEquipmentChange(id, equipped) {
    if (id === 'stick') currentScene?.setStickEquipped(equipped);
  },
  getItemAction(item) {
    return resolveItemAction(item, currentScene, inventoryState, showWorldMessage, say);
  },
  getContextAction(item) {
    const scene = currentScene;
    const target = scene?.nearbyYardObject();
    const use = objectItemUse(target, item);
    if (!use) return null;
    return { label: use.label, run() {
      if (use.discard) {
        if (!inventoryState.remove(item.id)) return;
        if (item.id === 'stick') scene.setStickEquipped(false);
        showWorldMessage('Предмет выброшен в урну.');
      } else {
        scene.nudgeManhole(target.prop, use.movement);
        say(use.message);
      }
    } };
  },
});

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

function clearWorldMessage() {
  clearTimeout(messageTimer);
  worldMessage.textContent = '';
  worldMessage.hidden = true;
}

function showWorldMessage(content) {
  clearWorldMessage();
  const dialogue = Array.isArray(content);
  worldMessage.classList.toggle('dialogue', dialogue);
  if (dialogue) renderDialogue(worldMessage, content);
  else worldMessage.textContent = content;
  worldMessage.hidden = pauseReasons.size > 0;
  messageTimer = setTimeout(clearWorldMessage, 3500);
}

function say(text, speaker = 'boy') {
  showWorldMessage([{ speaker, text }]);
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
  const gameplayPaused = [...pauseReasons].some((reason) => reason !== 'chess');
  if (currentScene && currentScene.paused !== paused) currentScene.setPause(paused);
  interaction.hidden = paused || !promptText;
  worldMessage.hidden = paused || !worldMessage.textContent;
  chess.setPaused(gameplayPaused);
  penalties.setPaused(paused, pauseReasons.has('platform') || pauseReasons.has('hidden'));
  platform.setActive(ready && !gameplayPaused);
}

function locationReady(scene) {
  currentScene = scene;
  scene.setStickEquipped(inventoryState.isEquipped('stick'));
  clearWorldMessage();
  shell.dataset.scene = scene.location.key;
  syncPause();

  if (!ready) {
    requestAnimationFrame(() => {
      ready = true;
      shell.dataset.ready = 'true';
      openInventory.disabled = false;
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
  inventory.close();
}

function toggleInventory() {
  if (!ready || controls.open || chess.isOpen() || penalties.inviteOpen()) return;
  if (inventory.isOpen()) inventory.close();
  else inventory.open();
}

openControls.addEventListener('click', showControls);
openInventory.addEventListener('click', toggleInventory);
controls.addEventListener('close', () => setPauseReason('controls', false));
document.addEventListener('visibilitychange', syncVisibility);
document.addEventListener('keydown', (event) => {
  if (chess.isOpen() || penalties.inviteOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
  if (inventory.handleKey(event)) return;
  if (event.code === 'KeyI' && !controls.open && !event.repeat) {
    event.preventDefault();
    toggleInventory();
    return;
  }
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
  scene: locations.map((location) => new LocationScene(location, gameInput,
    { showInteraction, showWorldMessage, say, clearWorldMessage, locationReady, openChess: () => chess.open(),
      invitePenalty: penalties.ask, penaltyFrame: penalties.show, addItem: inventoryState.add }, playerState)),
});

if (import.meta.env.DEV && new URLSearchParams(location.search).has('debug')) {
  window.__LETO_DEBUG__ = {
    snapshot: () => currentScene?.snapshot(),
    openChess: (fen) => chess.open(fen),
    poseJoints: () => currentScene?.playground?.pose?.joints,
    windFrame: (id) => currentScene?.wind?.entries.get(id)?.sprite.frame.name,
    positionPlayer: (x, y) => {
      if (!currentScene) return;
      currentScene.player.body.reset(x, y);
      currentScene.syncView();
    },
  };
}
