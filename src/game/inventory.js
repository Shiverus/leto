import stickIcon from '../assets/items/stick.png';

const COLUMNS = 4;
const ROWS = 3;
const ITEMS = [
  {
    id: 'stick',
    name: 'Деревянная палка',
    description: 'Крепкая ветка. Ею можно срубить крапиву, если подойти поближе.',
    icon: stickIcon,
  },
];

export function createInventory({ onOpenChange, getItemAction }) {
  const panel = document.querySelector('#inventory');
  const toggle = document.querySelector('#inventory-open');
  const grid = document.querySelector('#inventory-grid');
  const icon = document.querySelector('#inventory-icon');
  const name = document.querySelector('#inventory-item-name');
  const description = document.querySelector('#inventory-item-description');
  const message = document.querySelector('#inventory-message');
  const use = document.querySelector('#inventory-use');
  const cells = [];
  let selected = 0;

  for (let index = 0; index < COLUMNS * ROWS; index += 1) {
    const item = ITEMS[index];
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'inventory-cell';
    cell.setAttribute('aria-label', item?.name ?? `Пустая ячейка ${index + 1}`);
    if (item) {
      const image = document.createElement('img');
      image.src = item.icon;
      image.alt = '';
      cell.append(image);
    }
    cell.addEventListener('click', () => select(index));
    grid.append(cell);
    cells.push(cell);
  }

  function select(index, focus = true) {
    selected = index;
    for (const [i, cell] of cells.entries()) {
      cell.setAttribute('aria-pressed', String(i === selected));
      cell.tabIndex = i === selected ? 0 : -1;
    }
    const item = ITEMS[selected];
    name.textContent = item?.name ?? 'Пустая ячейка';
    description.textContent = item?.description ?? 'Здесь пока ничего нет.';
    icon.hidden = !item;
    if (item) icon.src = item.icon;
    message.textContent = '';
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
    const item = ITEMS[selected];
    const action = item && getItemAction(item.id);
    if (!action) {
      message.textContent = 'Действие недоступно';
      return;
    }
    close();
    action();
  }

  function handleKey(event) {
    if (!isOpen()) return false;
    const column = selected % COLUMNS;
    const row = Math.floor(selected / COLUMNS);
    const offsets = {
      ArrowLeft: column > 0 ? -1 : 0,
      ArrowRight: column < COLUMNS - 1 ? 1 : 0,
      ArrowUp: row > 0 ? -COLUMNS : 0,
      ArrowDown: row < ROWS - 1 ? COLUMNS : 0,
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

  document.querySelector('#inventory-close').addEventListener('click', close);
  use.addEventListener('click', tryUse);
  select(0, false);

  return { isOpen, open, close, handleKey };
}
