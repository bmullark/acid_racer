import { clamp } from '../util/math.js';
import { smashBurst } from './weaponEvents.js';
import { IMPORTANT } from './hudMessage.js';

const PINT_COLOR = [0.96, 0.9, 0.8];
const CRASH_COLOR = [1, 0.3, 0.2];
const PORTAL_COLOR = [0.5, 0.9, 1];
// what each pill has you shouting (weakest first), exactly as spelled, and for how long it stays up
const PILL_SHOUT = { cherry: 'YUUUPPP', tablet: 'YUUPPAAAHHHHH', ghost: 'YUUPPP OUVIHHHH' };
const SHOUT_SECONDS = 2.6;
const SLOWED_BY = { bolt: 'ORB HIT!', stall: 'STALLED!' };

/**
 * Turn the player's sim events (boost, crash, pickup ...) into sound, HUD
 * messages, camera shake and particles. `race` supplies { audio, hud, camera, effects, track, player, pints }.
 */
export function handlePlayerEvent(e, race) {
  const { audio, hud, camera, effects, track, player } = race;
  const sfx = audio.sfx;
  switch (e.type) {
    case 'boost': sfx.boost(); hud.flash('BOOST!', 0.7); break;
    case 'hop': sfx.blip(520, 0.08, 0.14); break;
    case 'pickup': handlePickup(e, race); break;
    case 'crash':
      sfx.crash(1); camera.kick(1);
      hud.flash(e.why === 'botched' ? 'BAD LANDING' : 'CRASH!', 1, IMPORTANT);
      effects.burst(player, track, CRASH_COLOR, 24);
      break;
    case 'smash': smashBurst(e.obstacle, race); sfx.crash(0.6); camera.kick(0.5); hud.flash('SMASH!', 0.8); break;
    case 'respawn': sfx.crash(1); camera.kick(1); hud.flash('OFF TRACK!', 1.2, IMPORTANT); break;
    case 'land': sfx.land(clamp(e.impact / 12, 0.2, 1)); camera.kick(clamp(e.impact / 20, 0, 0.6)); break;
    case 'scrape': sfx.bump(); break;
    case 'warp': handleWarp(e, race); break;
    case 'driftStart': sfx.driftStart(); break;
    case 'driftTier': sfx.driftTier(e.tier); break;
    case 'driftBoost': sfx.boost(); hud.flash(`DRIFT BOOST ${'I'.repeat(e.tier)}`, 0.9); break;
    case 'pump': sfx.pump(e.good, e.streak); hud.flash(e.good ? `PUMP x${e.streak}` : 'MISSED THE CREST', e.good ? 0.7 : 0.6); break;
    case 'slowed': if (!SLOWED_BY[e.why]) sfx.slowed(); hud.flash(SLOWED_BY[e.why] ?? 'SMOKED!', 1, IMPORTANT); break;       // an orb hit already sounds its crash (weaponEvents.js)
    case 'bump': sfx.bump(); camera.kick(0.4); break;
    case 'trick': sfx.trick(e.spins); hud.flash(`TRICK x${e.spins}  +BOOST`, 1.5); break;
    default: break;
  }
}

function handlePickup(e, race) {
  const { audio, hud, effects, track, player, pints } = race;
  if (e.kind === 'pint') {
    pints.count++;
    pints.active = true;
    if (e.pickup.cue) audio.playSample('drink', 1);               // the song's own "drink" vocal, where the song says it
    else audio.sfx.boost();
    hud.flash(player.charge === race.weapons.def.cost ? `${race.weapons.def.name} READY - F + ↓` : '🍺 DRINK!  +BOOST', 1.2);
    effects.burst(player, track, PINT_COLOR, 18);
  } else if (e.kind === 'tap') {
    audio.sfx.tap();
  } else if (e.kind === 'hat') {
    audio.sfx.hat();
  } else if (e.kind === 'sub') {
    audio.sfx.sub();
  } else if (e.kind === 'note') {
    audio.sfx.pluck(e.pickup.pitch);
  } else if (e.kind === 'portal') {
    effects.burst(player, track, PORTAL_COLOR, 24);
  } else if (e.kind === 'wallpad') {
    audio.sfx.boost(); hud.flash('WALL BOOST!', 0.7);
  } else if (e.pickup.surf) {
    audio.sfx.surf(clamp(Math.abs(e.pickup.x) / 9, 0, 1));
  } else {
    audio.sfx.blip(1175, 0.07, 0.18);
  }
}

function handleWarp(e, race) {
  race.audio.sfx.warp();
  race.camera.kick(0.8);
  race.hud.warpFlash();
  race.hud.flash(PILL_SHOUT[e.style], SHOUT_SECONDS, IMPORTANT);
}
