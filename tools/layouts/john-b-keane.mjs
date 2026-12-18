// Hand-built track for "John B Keane" (130 BPM, 724 beats). One beat = 10 track units.
// Piece lengths in beats: straight 4, short 2, 45s 4, 90s 6, hills 4, jump 8, booster 4, wallride 6, gauntlet 4,
// steep 6, sweep 12, loop 8.
// A trailing "+" on a straight adds an orb trail. Section comments are song beats.
const L = { leap: 12, sharpL: 4, sharpR: 4, straight: 4, short: 2, left45: 4, right45: 4, left90: 6, right90: 6, hillup: 4, hilldown: 4, jump: 8, booster: 4, wallride: 6, gauntlet: 4, steepup: 6, steepdown: 6, sweepL: 12, sweepR: 12, loopR: 8, loopL: 8, pump: 6 };

const out = [];
let beat = 0;
const sec = (name, start, zone, tokens) => {
  if (beat !== start) throw new Error(`section "${name}" should start at beat ${start} but the layout is at ${beat}`);
  for (const tok of tokens.trim().split(/\s+/)) {
    const orbs = tok.endsWith('+');
    const type = orbs ? tok.slice(0, -1) : tok;
    if (!L[type]) throw new Error('unknown piece ' + tok);
    out.push({ type, zone, ...(orbs ? { items: 'orbs' } : {}) });
    beat += L[type];
  }
};

// ---- intro: field recording, ambient; the first half drifts in an echo
sec('field intro',      0, 'echo', 'straight straight left45 right45');
sec('field intro 2',   16, 'none', 'straight+ hillup hilldown short short left45 straight right45 straight');
// ---- kick enters at 48: a booster marks it
sec('kick in',         48, 'none', 'booster straight left45 right45 straight+ hillup hilldown wallride straight left90 left90 straight short left45 right45');
// ---- operator at 112, flute at 128, riser into the drop
sec('build',          112, 'none', 'short short straight right45 left45');
sec('riser',          128, 'hype', 'straight left45 right45 booster');
// ---- drop 1 (144): pints every 8-16 beats, no gauntlets
sec('drop 1a',        144, 'none', 'left90 right90 straight wallride wallride booster jump straight left45 right45 steepup steepdown');
sec('drop 1b (hats)', 208, 'none', 'booster straight left90 short right90 short wallride short jump left45 right45 hillup hilldown booster straight');
// ---- breakdown: drums out, "take it and drink it" vocal at 324
sec('tunnel',         272, 'tunnel', 'straight left45 straight right45 straight left90 right90');
sec('echo',           304, 'echo', 'leap straight');                  // airy pads: one big floaty jump
sec('riser 2',        320, 'hype', 'left45 right45 straight booster');
// ---- drop 2 (336): wavetable enters
sec('drop 2a',        336, 'none', 'jump booster wallride wallride right90 right90 gauntlet straight jump left45 right45 hillup hilldown wallride booster gauntlet straight right45 left45 short');
// ---- drop 2b (432): crash cymbal at 464 lands on a jump
sec('drop 2b',        432, 'none', 'booster wallride wallride sweepL short short jump left45 right45 hillup hilldown gauntlet wallride booster left45 right45 straight jump short short short');
// ---- lush break at 528
sec('lush',           528, 'tunnel', 'straight left45 hillup right45');
sec('riser 3',        544, 'hype', 'straight hilldown booster straight');
// ---- final drop (560): everything on
sec('final drop',     560, 'none', 'jump booster wallride wallride right90 right90 short wallride left45 right45 jump loopR left90 right90');
// ---- wormhole (640-680): closed light tube, cockpit view; the filter sweeps open towards the exit
sec('wormhole',       640, 'worm', 'booster straight+ left45 right45 straight hillup hilldown booster straight+ straight');
// ---- the tube opens and the track finishes with a jump into the outro
sec('jump finish',    680, 'none', 'jump');
// ---- outro: the closing phrase at 692
sec('outro',          688, 'echo', 'straight left45 right45 straight hillup hilldown straight straight short short');
if (beat !== 724) throw new Error('layout is ' + beat + ' beats, song is 724');
// Corner pairs (consecutive 90s) picked by a search so the circuit sweeps around but never crosses itself.
const PAIR_OPS = [3, 2, 3, 2, 3, 1];
{
  const O = [['left90', 'left90'], ['right90', 'right90'], ['left90', 'right90'], ['right90', 'left90']];
  let k = 0;
  for (let i = 0; i + 1 < out.length; i++) {
    if (/90$/.test(out[i].type) && /90$/.test(out[i + 1].type)) { const o = O[PAIR_OPS[k++] ?? 2]; out[i].type = o[0]; out[i + 1].type = o[1]; i++; }
  }
}

// Sharper corners: every 90 becomes a tight 90 (4 beats) plus a short straight (2 beats), so the song stays in step.
const sharp = { left90: 'sharpL', right90: 'sharpR' };
for (let i = 0; i < out.length; i++) {
  const to = sharp[out[i].type];
  if (!to) continue;
  const zone = out[i].zone;
  out.splice(i, 1, { type: to, zone }, { type: 'short', zone });
  i++;
}

export default out;
