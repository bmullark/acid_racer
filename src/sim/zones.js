/**
 * Music zones: a per-piece treatment the audio engine applies while the player
 * is on that piece. `color` is linear RGB used for track tinting in the renderer.
 */
export const ZONES = {
  none:   { name: 'No effect',        short: '—',      color: [0, 0, 0],       note: 'Music plays untouched.' },
  tunnel: { name: 'Tunnel',           short: 'TUNNEL', color: [0.35, 0.25, 1], note: 'Music is muffled under a low-pass filter. Exit opens it up.' },
  echo:   { name: 'Echo Canyon',      short: 'ECHO',   color: [0.1, 0.85, 1],  note: 'Music is fed into a beat-synced delay.' },
  worm:   { name: 'Wormhole',         short: 'WORM',   color: [0.6, 0.2, 1],   note: 'Closed light tube, cockpit view. Music sweeps open as you reach the exit.' },
  hype:   { name: 'Hype Riser',       short: 'RISER',  color: [1, 0.2, 0.75],  note: 'High-pass sweep builds across the piece, then drops open.' },
};

export const ZONE_IDS = Object.keys(ZONES);
