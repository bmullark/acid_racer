import { el } from '../../util/dom.js';
import { SOUND_KEYS } from '../../app/soundSettings.js';

const LABELS = { music: 'MUSIC', effects: 'EFFECTS', boost: 'BOOST & WIND' };

/** Volume sliders for the music, the effects and the boost; they take effect (and are saved) as you drag. */
export function soundScreen(menu) {
  const { sound } = menu.app;
  const rows = SOUND_KEYS.map((key) => {
    const value = el('span', { class: 'sound-value' }, `${Math.round(sound.values[key] * 100)}`);
    const slider = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(sound.values[key] * 100)), 'aria-label': `${LABELS[key]} volume` });
    slider.addEventListener('input', () => { sound.set(key, Number(slider.value) / 100); value.textContent = slider.value; });
    return el('label', { class: 'sound-row' }, el('span', {}, LABELS[key]), slider, value);
  });
  return el('div', { class: 'menu-screen sound' },
    el('h2', {}, 'SOUND'),
    el('div', { class: 'sound-list' }, ...rows),
    el('p', { class: 'blurb' }, 'Effects covers every racing sound; boost & wind is the boost and the rush of speed within it.'),
    el('div', { class: 'menu-row' }, menu.button('◀ BACK', () => menu.show('main'))));
}
