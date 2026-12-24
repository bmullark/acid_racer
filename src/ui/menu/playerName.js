import { el } from '../../util/dom.js';

const KEY = 'acid_racer.name';

/** The name shown to other racers; remembered between visits. */
export function getPlayerName() {
  try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; }
}

export function setPlayerName(name) {
  try { localStorage.setItem(KEY, name); } catch (e) { /* storage unavailable */ }
}

/** The name box shown before going online. `fallback` fills it in for someone who has not picked a name yet. */
export function nameField(fallback = '') {
  const input = el('input', { class: 'menu-input', maxlength: '18', placeholder: 'YOUR NAME', autocomplete: 'nickname', spellcheck: 'false', enterkeyhint: 'done', value: getPlayerName() || fallback });
  input.oninput = () => setPlayerName(input.value.trim());
  input.onkeydown = (e) => { if (e.key === 'Enter') input.blur(); };
  return { input, root: el('label', { class: 'field' }, el('span', {}, 'YOUR NAME'), input) };
}
