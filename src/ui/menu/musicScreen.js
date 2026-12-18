import { el } from '../../util/dom.js';
import { libraryEntries } from '../../app/songLibrary.js';
import { ARTIST, ARTIST_URL, COPYRIGHT_YEAR, soundcloudUrl, songCredits } from '../../app/credits.js';

/** An outbound link that opens in a new tab and leaks nothing back to this page. */
export const listenLink = (href, label = 'LISTEN ON SOUNDCLOUD ↗') =>
  el('a', { class: 'listen-link', href, target: '_blank', rel: 'noopener noreferrer' }, label);

/** Credits and the music licence, with a SoundCloud link per song where there is one. */
export function musicScreen(menu) {
  const rows = libraryEntries().map((e) => {
    const href = soundcloudUrl(e);
    const { samples, ai } = songCredits(e);
    return el('li', {},
      el('div', { class: 'music-title' }, el('b', {}, e.name.toUpperCase()), href ? listenLink(href, 'SOUNDCLOUD ↗') : null),
      samples.length ? el('small', {}, `Samples: ${samples.join(' · ')}`) : null,
      ai ? el('small', { class: 'ai' }, `AI: ${ai}`) : null);
  });
  return el('div', { class: 'menu-screen music' },
    el('h2', {}, 'THE MUSIC'),
    el('p', { class: 'blurb' }, `Music by ${ARTIST}, with the samples credited under each song. Race to it, build tracks to it, and listen or download for free for your own listening.`),
    el('ul', { class: 'music-list' }, ...rows),
    ARTIST_URL ? listenLink(ARTIST_URL, `MORE FROM ${ARTIST.toUpperCase()} ↗`) : null,
    el('p', { class: 'licence' },
      `Music © ${COPYRIGHT_YEAR} ${ARTIST}. All rights reserved. No commercial use, re-uploading, remixing or sampling, Content ID or fingerprint registration, or AI/ML training or text-and-data mining without written permission. The game's code is open source (MIT).`),
    el('div', { class: 'menu-row' }, menu.button('◀ BACK', () => menu.show('main'))));
}
