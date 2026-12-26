import stickIcon from '../assets/items/stick.png';
import shovelIcon from '../assets/items/shovel.png';
import sandwichIcon from '../assets/items/sandwich.png';
import spadeIcon from '../assets/items/spade.png';
import coinIcon from '../assets/items/coin.png';
import wireIcon from '../assets/items/wire.png';
import { INVENTORY_COLUMNS as COLUMNS, INVENTORY_ROWS as ROWS } from './items.js';

const ICONS = { stick: stickIcon, shovel: shovelIcon, sandwich: sandwichIcon, spade: spadeIcon, coin: coinIcon, wire: wireIcon };

export function createInventory({ state, onOpenChange, onEquipmentChange, getItemAction, getContextAction, canAct }) {
  const panel = document.querySelector('#inventory');
  const toggle = document.querySelector('#inventory-open');
  const grid = document.querySelector('#inventory-grid');
  const icon = document.querySelector('#inventory-icon');
  const name = document.querySelector('#inventory-item-name');
  const description = document.querySelector('#inventory-item-description');
  const message = document.querySelector('#inventory-message');
  const cells = [];
  let selected = 0;

  for (let index = 0; index < COLUMNS * ROWS; index += 1) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'inventory-cell';
    cell.addEventListener('click', () => select(index));
    grid.append(cell);
    cells.push(cell);
  }

  function renderItems() {
    for (const [index, cell] of cells.entries()) {
      const item = state.itemAt(index);
      const equipped = Boolean(item && state.isEquipped(item.id));
      cell.setAttribute('aria-label', item?.name ?? `Пустая ячейка ${index + 1}`);
      cell.dataset.equipped = String(equipped);
      if (equipped) cell.setAttribute('aria-description', 'Экипировано');
      else cell.removeAttribute('aria-description');
      cell.replaceChildren();
      if (item) {
        const image = document.createElement('img');
        image.src = ICONS[item.id];
        image.alt = '';
        cell.append(image);
      }
    }
  }

  function select(index, focus = true) {
    selected = index;
    for (const [i, cell] of cells.entries()) {
      cell.setAttribute('aria-pressed', String(i === selected));
      cell.tabIndex = i === selected ? 0 : -1;
    }
    const item = state.itemAt(selected);
    name.textContent = item?.name ?? '';
    description.textContent = item?.description ?? '';
    icon.hidden = !item;
    if (item) icon.src = ICONS[item.id];
    message.textContent = item && canAct() ? getContextAction(item)?.label ?? '' : '';
    if (focus) cells[selected].focus({ preventScroll: true });
  }

  function isOpen() {
    return !panel.hidden;
  }

  function open() {
    if (isOpen()) return;
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    onOpenChange(true);
    renderItems();
    select(selected);
  }

  function close() {
    if (!isOpen()) return;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    onOpenChange(false);
    toggle.focus({ preventScroll: true });
  }

  function tryUse() {
    if (!isOpen()) return;
    const item = state.itemAt(selected);
    if (!item) return;
    const allowed = canAct();
    const context = allowed && getContextAction(item);
    if (!context && allowed && item.equipable === 1) {
      const equipped = state.toggleEquipment(item.id);
      onEquipmentChange(item.id, equipped);
      renderItems();
      select(selected);
      return;
    }
    const action = context?.run ?? (allowed && getItemAction(item));
    if (!action) {
      message.textContent = 'Действие недоступно';
      return;
    }
    close();
    action();
    renderItems();
    select(selected, false);
  }

  function handleKey(event) {
    if (!isOpen()) return false;
    const column = selected % COLUMNS;
    const row = Math.floor(selected / COLUMNS);
    const offsets = {
      ArrowLeft: column > 0 ? -1 : 0,
      KeyA: column > 0 ? -1 : 0,
      ArrowRight: column < COLUMNS - 1 ? 1 : 0,
      KeyD: column < COLUMNS - 1 ? 1 : 0,
      ArrowUp: row > 0 ? -COLUMNS : 0,
      KeyW: row > 0 ? -COLUMNS : 0,
      ArrowDown: row < ROWS - 1 ? COLUMNS : 0,
      KeyS: row < ROWS - 1 ? COLUMNS : 0,
    };
    if (Object.hasOwn(offsets, event.code)) {
      event.preventDefault();
      select(selected + offsets[event.code]);
    } else if (event.code === 'Escape' || event.code === 'KeyI') {
      event.preventDefault();
      if (!event.repeat) close();
    } else if (event.code === 'KeyE') {
      event.preventDefault();
      if (!event.repeat) tryUse();
    } else {
      return false;
    }
    return true;
  }

  renderItems();
  select(0, false);

  return { isOpen, open, close, handleKey };
}
