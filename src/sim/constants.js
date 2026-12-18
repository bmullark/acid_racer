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
export const BEAT_UNITS = 10;     // track units covered per beat at cruise speed
export const RUNOFF_LEN = 60;     // flat run-off after the finish line

// ---- ship physics
export const GRAVITY = 9;         // floaty on purpose
export const HOVER = 1.2;         // ship centre height above the surface
export const HOP_VY = 7.5;        // vertical launch speed of a hop
export const OBSTACLE_HEIGHT = 3.5;   // a hop clears obstacles of this height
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
export const LOOP_MIN_SPEED = 0.97;   // fraction of V0 the loop holds you at (nobody falls off a loop)

// ---- jump pieces: units from the piece start. The ordinary jump is `JUMP`; the leap is longer, higher and floatier.
export const JUMP = { rampEnd: 24, gapEnd: 48, up: 0.5, gap: -0.0375, land: -0.32, len: 80 };
export const LEAP_JUMP = { rampEnd: 32, gapEnd: 88, up: 0.9, gap: -0.03, land: -0.5, len: 120, lip: true };

// ---- song sync
/** Where on the track the player nominally is at a given song beat. */
export const PLAYER_START_S = 2;
export const beatToTrackS = (beat) => PLAYER_START_S + beat * BEAT_UNITS;

// ---- portals (the "mask": a short invincible speed burst)
export const WARP_SECONDS = 2.5;      // how long a portal's warp lasts
export const WARP_BOOST = 0.55;       // extra speed multiplier while warping, on top of full boost
export const PORTAL_REACH_X = 1.7;    // portals are small: you have to aim at them

// ---- rhythm layer (taps on the snare, notes on the melody)
export const TAP_BOOST = 0.4;         // boost a tap gives (full boost is 1)
export const NOTE_BOOST = 0.5;
export const HAT_BOOST = 0.3;         // green hat orbs: small, frequent
export const SUB_BOOST = 0.65;        // orange bass orbs: big and rare
export const SUB_CHARGE = 0.5;        // weapon charge a bass orb adds (a pint adds 1)
// ---- the orb shot: orbs you collect are ammunition, fired ahead as a bolt that slows the first racer it hits
export const BOLT_COST = 3;           // orbs a shot needs (a boost orb pickup of any kind counts as one)
export const MAX_ORBS = 9;            // the most orbs a ship carries
export const BOLT_SPEED = 55;         // how much faster than the shooter the bolt travels (units / sim-second)
export const BOLT_RANGE = 180;        // it fizzles out after this far
export const BOLT_SLOW = 0.5;         // speed multiplier on the racer it hits ...
export const BOLT_SECONDS = 2;        // ... for this long
export const MAX_BOOST = 1.3;         // a character who is good at an orb can push boost past full
