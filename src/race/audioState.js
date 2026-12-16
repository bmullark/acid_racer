import { V0, WARP_SECONDS } from '../sim/constants.js';
import { clamp } from '../util/math.js';

/**
 * Progress 0..1 through the contiguous run of pieces sharing the player's zone
 * (so a riser can span several pieces and build across all of them).
 */
export function zoneRunProgress(track, player) {
  const pieces = track.pieces;
  const here = Math.min(track.sample(player.s).piece, pieces.length - 1);
  const zone = pieces[here]?.zone || 'none';
  if (zone === 'none') return 0;
  let a = here, b = here;
  while (a > 0 && pieces[a - 1].zone === zone) a--;
  while (b < pieces.length - 1 && pieces[b + 1].zone === zone) b++;
  const start = track.pieceRange(a)[0], end = track.pieceRange(b)[1];
  return clamp((player.s - start) / (end - start), 0, 1);
}

/** Everything the reactive music mix needs to know about the player this frame. */
export function buildAudioState(player, rivals, track, finished) {
  const S = track.sample(player.s);
  const piece = track.pieces[Math.min(S.piece, track.pieces.length - 1)];
  return {
    speed01: clamp(player.vs / (V0 * 1.6), 0, 1),
    boost: player.boostEnv,
    air: !player.grounded,
    airTime: player.grounded ? 0 : player.airTime,
    crash: player.crashEnv,
    wall: player.wallRide,
    scrape: player.scraping,
    zone: finished ? 'none' : player.warp > 0 ? 'worm' : (piece ? piece.zone : 'none'),         // a portal warp sounds like a wormhole
    zoneT: player.warp > 0 ? clamp(1 - player.warp / WARP_SECONDS, 0, 1) : zoneRunProgress(track, player),
    vs: player.vs,
    rivals: rivals.map((d) => ({ ds: d.ship.s - player.s, dx: d.ship.x - player.x, vs: d.ship.vs })),
  };
}
