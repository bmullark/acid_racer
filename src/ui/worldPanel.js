import { $, el } from '../util/dom.js';
import { THEMES, THEME_IDS, CUSTOM_COLORS, customDefaults } from '../gfx/themes.js';
import { WEAPONS, WEAPON_IDS, COST_RANGE, resolveWeapon } from '../sim/weapons.js';

const option = (value, label, selected) => el('option', { value, ...(selected ? { selected: '' } : {}) }, label);

/**
 * The builder's WORLD panel: pick the track's look (preset + four colour overrides)
 * and its weapon (type + how many pints it costs). Both live in the project, so
 * they save, undo and share with the track. Built once; `sync` follows project changes.
 */
export function bindWorldPanel(app) {
  const { project } = app;
  const root = $('world-panel');

  const preset = el('select', { id: 'theme-preset', title: 'The world this race happens in' });
  preset.replaceChildren(...THEME_IDS.map((id) => option(id, THEMES[id].name)));
  const pickers = CUSTOM_COLORS.map((c) => {
    const input = el('input', { type: 'color', title: `Override the ${c.label.toLowerCase()} colour`, 'data-key': c.key });
    return { key: c.key, input, wrap: el('label', { class: 'swatch' }, input, el('span', {}, c.label)) };
  });
  const reset = el('button', { title: 'Back to the preset colours' }, 'RESET COLOURS');

  const weapon = el('select', { id: 'weapon-type', title: 'What collected pints unlock' });
  weapon.replaceChildren(...WEAPON_IDS.map((id) => option(id, WEAPONS[id].name)));
  const cost = el('input', { type: 'number', id: 'weapon-cost', min: COST_RANGE[0], max: COST_RANGE[1], title: 'Pints needed to fire' });
  const note = el('div', { class: 'note' });

  root.replaceChildren(
    el('summary', {}, 'WORLD & WEAPON'),
    preset,
    el('div', { class: 'swatches' }, ...pickers.map((p) => p.wrap)),
    reset,
    el('div', { class: 'sub' }, 'WEAPON'),
    el('div', { class: 'row' }, weapon, el('label', { class: 'cost' }, '🍺 ×', cost)),
    note);

  /** Show the project's values in the controls. */
  const sync = () => {
    const { theme } = project;
    const defaults = customDefaults(theme.preset);
    preset.value = theme.preset;
    for (const p of pickers) p.input.value = theme.custom[p.key] || defaults[p.key];
    const def = resolveWeapon(project.weapon);
    weapon.value = def.id;
    cost.value = def.cost;
    note.textContent = `${def.note} Fire with F after ${def.cost} pint${def.cost > 1 ? 's' : ''}.`;
  };

  preset.onchange = () => project.setTheme({ preset: preset.value, custom: {} });
  for (const p of pickers) {
    p.input.onchange = () => project.setTheme({ preset: project.theme.preset, custom: { ...project.theme.custom, [p.key]: p.input.value } });
  }
  reset.onclick = () => project.setTheme({ preset: project.theme.preset, custom: {} });
  weapon.onchange = () => project.setWeapon({ id: weapon.value, cost: resolveWeapon({ id: weapon.value }).cost });
  cost.onchange = () => project.setWeapon({ id: project.weapon.id, cost: Number(cost.value) });

  project.onChange(sync);
  sync();
}
