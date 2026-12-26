export const INVENTORY_COLUMNS = 4;
export const INVENTORY_ROWS = 5;

export const ITEMS = {
  coin: {
    id: 'coin',
    name: 'Рубль',
    description: 'Потемневшая монета из тайника под голубятней.',
    equipable: 0,
    coupling: 0,
  },
  wire: {
    id: 'wire',
    name: 'Проволока',
    description: 'Кусок жёсткой проволоки, свёрнутый в кольцо.',
    equipable: 0,
    coupling: 0,
  },
  stick: {
    id: 'stick',
    name: 'Деревянная палка',
    description: 'Крепкая ветка, похожая на меч. Взяв её в руки, можно срубить крапиву.',
    equipable: 1,
    coupling: 0,
  },
  shovel: {
    id: 'shovel',
    name: 'Детская лопатка',
    description: 'Красная пластмассовая лопатка для игр в песочнице.',
    equipable: 0,
    coupling: 1,
  },
  sandwich: {
    id: 'sandwich',
    name: 'Бутерброд',
    description: 'Хлеб с сыром и колбасой. Можно перекусить во время прогулки.',
    equipable: 0,
    coupling: 0,
    script: 'eat-sandwich',
  },
  spade: {
    id: 'spade',
    name: 'Штыковая лопата',
    description: 'Лопата с деревянным черенком. Ей можно выбить ковёр во дворе.',
    equipable: 0,
    coupling: 1,
  },
};

export function createInventoryState(initialItems = []) {
  const slots = Array(INVENTORY_COLUMNS * INVENTORY_ROWS).fill(null);
  const equipped = new Set();

  function add(id) {
    const free = slots.indexOf(null);
    if (!Object.hasOwn(ITEMS, id) || slots.includes(id) || free === -1) return false;
    slots[free] = id;
    return true;
  }

  for (const id of initialItems) add(id);

  return {
    add,
    itemAt(index) { return ITEMS[slots[index]]; },
    isEquipped(id) { return equipped.has(id); },
    toggleEquipment(id) {
      if (!slots.includes(id) || ITEMS[id]?.equipable !== 1) return false;
      if (equipped.has(id)) {
        equipped.delete(id);
        return false;
      }
      equipped.add(id);
      return true;
    },
    remove(id) {
      const index = slots.indexOf(id);
      if (index === -1) return false;
      slots[index] = null;
      equipped.delete(id);
      return true;
    },
  };
}
