/**
 * Every tuning number the simulation, the track and the song-sync logic share.
 * One file so that a "why is it 10 units per beat?" question has exactly one answer.
 *
 * All speeds are tuned at 120 BPM. The race loop scales time by (bpm / 120) so a
 * track is geometrically identical at any tempo - see docs/architecture/simulation.md.
 */

// ---- track sampling and tempo sync
export const STEP = 2;            // distance between track samples (units)
export const V0 = 20;             // cruise speed (units / sim-second at 120 BPM)
export const BEAT_UNITS = 10;     // track units covered per beat at cruise speed (pieces are multiples of it)
/**
 * How much faster than cruise a racer really goes: throttle held and boosting often. A song's beats are laid
 * along the track at this pace, so a race lasts about as long as its song (at cruise it was over in half the song).
 * Was 1.75, but races ran later and later behind the song and outlasted it. The AI pack averages 1.4-1.7 (about
 * 1.5) on the shipped tracks; the song pull (SONG_PULL_*, below) catches up anyone who falls behind.
 * See docs/decisions/034-race-pace.md and 042-song-sync.md.
 */
export const RACE_PACE = 1.55;
export const UNITS_PER_BEAT = BEAT_UNITS * RACE_PACE;   // track units per beat of the song
export const RUNOFF_LEN = 60;     // flat run-off after the finish line

// ---- ship physics
export const THROTTLE = 1.25;     // speed multiplier while holding forward (players and AI alike)
export const BRAKE = 0.45;        // taken off the multiplier while holding back
export const AI_BOOST_BEATS = 1;  // the AI picks up a boost every beat (at 120 BPM), as a player does from orbs ...
export const AI_BOOST = 0.5;      // ... this strong (scaled by its skill; full boost is 1). Much more and bots overshoot jumps
export const GRAVITY = 9;         // floaty on purpose
export const HOVER = 1.2;         // ship centre height above the surface
export const HOP_VY = 7.5;        // vertical launch speed of a hop
export const OBSTACLE_HEIGHT = 3.5;   // a hop clears obstacles of this height
export const FENCE_HEIGHT = 2.2;      // the rhythm layer's fences (hurdles): a hop clears them
export const FENCE_DEPTH = 1.4;       // how close along the track counts as running into one
export const FENCE_GAP = { from: 2, to: 8 };      // the hole in the road after a fence, in units past it (multiples of STEP)
export const GAP_FALL = 2.5;          // sink this far into the hole and you are gone; at any decent speed you reach the far side first
export const SMASH_BOOST = 0.25;      // with more boost than this you go through fences and gauntlet blocks, not into them
export const TAU = Math.PI * 2;

// ---- cross-section
export const PIPE_FLAT = 3;       // half-width of the flat centre before a wall starts to curve up
export const PIPE_CURVE = 0.06;   // wall curvature
export const BASE_HALF_WIDTH = 8;     // road half-width
export const PAD_HALF_WIDTH = 4.2;    // a boost pad catches a ship this close to the centre line (the painted stripe is just inside)
export const WALL_EXTRA_WIDTH = 12;   // extra half-width a full-height wall adds on its side
export const CORNER_WALL = 0.85;      // outer bobsleigh wall height on banked turns
export const BANK_GAIN = 12.5;        // radians of bank per (radian / unit) of curvature
export const SWEEP_BANK_GAIN = 30;    // long sweeps bank much harder
export const BANK_MAX = 0.45;         // steepest bank (radians)
export const LOOP_DRIFT = 26;         // sideways shift across one loop, so the exit clears the entry
export const CORK_RADIUS = 11;        // a corkscrew is a helix this far round a straight axis: you roll right over without the road meeting itself
export const TURN_CORK_DRIFT = 60;    // a turning corkscrew drifts toward its turn this far, so its exit tucks in beside the entry instead of crossing it
export const LOOP_MIN_SPEED = 0.97;   // fraction of V0 the loop holds you at (nobody falls off a loop)

export const LOOP_STEER = 1.35;        // steering authority in a loop: the road is flat and narrow there, so the craft must feel free on it
export const LOOP_COAST = 0.5;        // how fast speed above the target bleeds off in a loop (1.6 on the road): you carry your run-up through
export const LOOP_PADS = [0.1, 0.45, 0.8];    // where a loop's boost pads start, as fractions of its length
export const LOOP_PAD_LEN = 8;
// flying into a loop: the craft comes down onto the road over this many units, longer from higher up (loopEntry.js)
export const LOOP_SWOOP_MIN = 8;
export const LOOP_SWOOP_PER_HEIGHT = 5;
export const LOOP_SWOOP_MAX = 0.25;   // ... but within this much of the piece: past upright, "above" the road is the wrong side of it

// ---- following a bend in the air: the craft leans in as if the bank carried on up (looks only)
export const AIR_LEAN = 0.018;        // radians per unit of sideways pull (curvature x speed squared)
export const AIR_LEAN_EDGE = 0.3;     // extra lean at the outside edge of the track
export const AIR_LEAN_MAX = 0.85;

// ---- jump pieces: units from the piece start. The ordinary jump is `JUMP`; the leap is longer, higher and floatier.
export const JUMP = { rampEnd: 24, gapEnd: 48, up: 0.5, gap: -0.0375, land: -0.32, len: 80 };
export const LEAP_JUMP = { rampEnd: 32, gapEnd: 88, up: 0.9, gap: -0.03, land: -0.5, len: 120, lip: true };

// ---- song sync
/** Where on the track the player nominally is at a given song beat (racing at RACE_PACE). */
export const PLAYER_START_S = 2;
export const beatToTrackS = (beat) => PLAYER_START_S + beat * UNITS_PER_BEAT;
/**
 * The song pull: a racer who falls behind where the song says they should be (beatToTrackS) gets a little extra
 * speed until they catch up, so a crash or a slow start doesn't leave the track out of step with the music for
 * the rest of the race. Nothing when on time or ahead: a fast racer is never held back.
 */
export const SONG_PULL_SLACK = 1;     // beats behind before it starts
export const SONG_PULL_FULL = 6;      // beats behind (past the slack) for the full pull
export const SONG_PULL_MAX = 0.2;     // the full pull: +20% speed

// ---- portals (the "mask": a short invincible speed burst)
/** Each pill's warp, weakest first: how long it lasts and the extra speed multiplier, on top of full boost. */
export const WARPS = {
  cherry: { seconds: 1.6, boost: 0.35 },
  tablet: { seconds: 2.5, boost: 0.55 },
  ghost:  { seconds: 3.4, boost: 0.75 },
};
export const PORTAL_REACH_X = 1.7;    // portals are small: you have to aim at them

// ---- rhythm layer (taps on the snare, notes on the melody)
export const ORB_HEIGHT = 1.2;        // every orb floats this far above the road
export const TAP_BOOST = 0.4;         // boost a tap gives (full boost is 1)
export const NOTE_BOOST = 0.5;
export const HAT_BOOST = 0.3;         // hat orbs: small, frequent
export const SUB_BOOST = 0.65;        // bass orbs: big and rare
export const SUB_CHARGE = 0.5;        // weapon charge a bass orb adds (a pint adds 1)
// ---- the orb shot: every orb you collect is one shot, fired straight out of the nose (see sim/orbShot.js)
export const MAX_ORBS = 5;            // the most orbs (shots) a ship carries
export const BOLT_COOL = 0.35;        // sim-seconds between shots (above the server's FIRE_COOLDOWN_MS at any tempo up to 200 BPM)
export const BOLT_SPEED = 55;         // how much faster than the shooter the bolt travels (units / sim-second)
export const BOLT_RANGE = 180;        // it fizzles out after this far
export const BOLT_SLOW = 0.8;         // one hit is a jolt: this speed multiplier ...
export const BOLT_SECONDS = 0.5;      // ... for this long
export const BOLT_STALL_HITS = 3;     // the hit that stalls a racer (their count starts again after)
export const BOLT_STALL_KEEP = 0.2;   // a stall keeps this much of the racer's speed ...
export const BOLT_STALL_SLOW = 0.15;  // ... and holds them near a standstill ...
export const BOLT_STALL_SECONDS = 1.4;    // ... for this long
export const TRICK_HOLD_PER_SPIN = 0.6;   // sim-seconds of full boost held, for each spin past the first in one air, before it decays
export const MAX_BOOST = 1.3;         // a character who is good at an orb can push boost past full
