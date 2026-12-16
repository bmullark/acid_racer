const KEY = 'acid_racer.name';

/** The name shown to other racers; remembered between visits. */
export function getPlayerName() {
  try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; }
}

export function setPlayerName(name) {
  try { localStorage.setItem(KEY, name); } catch (e) { /* storage unavailable */ }
}
