const damage = new Map();
const scales = [1, 0.9, 0.78, 0.66, 0.51, 0.36];

export function nettleDamage(id) {
  return damage.get(id);
}

export function nettleStage(id) {
  const state = nettleDamage(id);
  return state ? Math.floor(scales.length * state.hits / state.required) : 0;
}

export function nettleScale(id) {
  return scales[nettleStage(id)] ?? 0;
}

export function strikeNettle(id, random = Math.random) {
  const state = nettleDamage(id) ?? { hits: 0, required: 3 + Math.floor(random() * 4) };
  const next = { ...state, hits: Math.min(state.required, state.hits + 1) };
  damage.set(id, next);
  return next;
}

export function isNettleCut(id) {
  const state = nettleDamage(id);
  return Boolean(state && state.hits === state.required);
}

export function cutNettle(id) {
  const required = nettleDamage(id)?.required ?? 1;
  damage.set(id, { hits: required, required });
}

export function resetCutNettles() {
  damage.clear();
}
