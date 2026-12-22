import { V0 } from '../sim/constants.js';

const BEATS_PER_COUNT = 2;        // 3 - 2 - 1 - GO, a number every two beats (one a beat was too quick to read); the music starts on GO
const COUNTDOWN_BEATS = 4 * BEATS_PER_COUNT;

/**
 * How a race gets going: the aerial intro (a new offline race; not on a retry, and not online, where the start instant is the server's), then
 * 3-2-1 on the beat, then GO, when the song starts and everyone is released. `race` is the Race (race.js).
 * state: 'intro' -> 'countdown' -> 'racing'
 */
export function beginStart(race, { intro }) {
  race.countdownBeat = -1;
  if (intro && !race.online) {
    race.state = 'intro';
    race.flyover.start(race.track);
    race.hud.setCountdown('');
    race.hud.flash(race.setup.course.name, 3);
  } else beginCountdown(race);
}

function beginCountdown(race) {
  race.state = 'countdown';
  race.countdownStart = race.audio.ctx.currentTime;
}

/** Each frame before GO. */
export function updateStart(race) {
  if (race.state === 'intro') { if (!race.flyover.active) beginCountdown(race); return; }
  if (race.state !== 'countdown') return;
  if (race.online) updateOnlineCountdown(race);
  else updateCountdown(race);
}

/** 3-2-1 on the beat, every two beats; the song kicks in exactly on GO. */
function updateCountdown(race) {
  const { audio, hud } = race;
  const elapsed = audio.ctx.currentTime - race.countdownStart;
  const beat = Math.floor(elapsed / (audio.beatDur * BEATS_PER_COUNT));
  if (beat !== race.countdownBeat) {
    race.countdownBeat = beat;
    if (beat < 3) { audio.sfx.blip(660, 0.15, 0.3); hud.setCountdown(String(3 - beat)); }
    else if (beat === 3) { audio.sfx.blip(1320, 0.4, 0.35); hud.setCountdown('GO'); }
  }
  if (elapsed >= audio.beatDur * COUNTDOWN_BEATS - 0.02) beginRacing(race);
}

/** Online: 3-2-1 counts down to the server's shared start instant, so everyone leaves together. */
function updateOnlineCountdown(race) {
  const { audio, hud } = race;
  const beats = race.online.msToGo() / (audio.beatDur * 1000);
  const n = Math.ceil(beats / BEATS_PER_COUNT);
  if (n !== race.countdownBeat) {
    race.countdownBeat = n;
    if (n >= 1 && n <= 3) { audio.sfx.blip(660, 0.15, 0.3); hud.setCountdown(String(n)); }
    else if (n > 3) hud.setCountdown('GET READY');
  }
  if (beats <= 0) beginRacing(race);
}

/** The lights go green: the song starts and everyone is released. */
function beginRacing(race) {
  const { audio, hud } = race;
  race.state = 'racing';
  audio.sfx.blip(1320, 0.4, 0.35);
  const late = race.online?.secondsSinceGo() ?? 0;              // a spectator may arrive part-way through the race
  audio.play((audio.song ? audio.song.offset : 0) + late, { loop: true });
  race.time = late;
  race.ships.forEach((s) => { if (!s.remote) s.vs = V0 * 0.55; });
  if (late < 1) hud.flash('GO!', 0.8);
  hud.hideCountdown();
}
