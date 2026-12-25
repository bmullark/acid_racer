import { el } from '../util/dom.js';
import { artistOf, listenUrl } from '../app/credits.js';
import { libraryEntries } from '../app/songLibrary.js';

const STATION = 'ACID FM';

/**
 * The now-playing card, in the style of a racing game's in-car radio: station, song, artist.
 * It is a link: SoundCloud for the song (or the artist's page), in a new tab.
 */
export function radioDisplay(extraClass = '') {
  const station = el('small', { class: 'radio-station' }, STATION);
  const title = el('b', { class: 'radio-title' });
  const artist = el('small', { class: 'radio-artist' });
  const node = el('a', { class: `radio hidden ${extraClass}`, target: '_blank', rel: 'noopener noreferrer', title: 'Listen on SoundCloud' },
    el('span', { class: 'radio-eq', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i')),
    el('span', { class: 'radio-text' }, station, title, artist));
  node.parts = { station, title, artist };
  return node;
}

/** Put a song on the card (null hides it). A new song slides in again; `hint` replaces the station line. */
export function showOnRadio(node, song, { playing = true, hint = '' } = {}) {
  node.classList.toggle('hidden', !song);
  if (!song) return;
  if (node.parts.title.textContent !== song.title.toUpperCase()) {
    node.classList.remove('tuned');
    void node.offsetWidth;                      // restart the slide-in animation
    node.classList.add('tuned');
  }
  node.parts.title.textContent = song.title.toUpperCase();
  node.parts.station.textContent = hint ? `${STATION} · ${hint}` : STATION;
  node.parts.artist.textContent = `${song.artist.toUpperCase()} · SOUNDCLOUD ↗`;
  node.href = song.href;
  node.classList.toggle('on', playing);
}

/** What the card shows for the song the engine holds: library songs only (not the demo or a file you loaded). */
export function songOnRadio(song) {
  const entry = song?.id ? libraryEntries().find((e) => e.id === song.id) : null;
  return entry ? { title: entry.name, artist: artistOf(entry), href: listenUrl(entry) } : null;
}
