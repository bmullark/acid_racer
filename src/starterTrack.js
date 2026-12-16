/**
 * Starter layout, laid out against the built-in 128 BPM demo song:
 * intro -> riser build -> drop -> tunnel/echo breakdown -> drop 2 -> outro.
 */
const L = (type, zone = 'none') => ({ type, zone });

export const STARTER = [
  // intro
  L('straight'), L('straight'), L('left45'), L('right45'), L('straight'), L('hillup'), L('straight'), L('hilldown'),
  // build (riser)
  L('right45', 'hype'), L('left45', 'hype'), L('straight', 'hype'), L('booster', 'hype'), L('straight', 'hype'), L('straight', 'hype'), L('short', 'hype'), L('short', 'hype'), L('straight', 'hype'),
  // drop A
  L('jump'), L('booster'), L('left90'), L('right90'), L('straight'), L('wallride'), L('wallride'), L('hillup'), L('hilldown'), L('jump'), L('straight'), L('right45'), L('left45'), L('booster'), L('straight'),
  // breakdown
  L('straight', 'tunnel'), L('left45', 'tunnel'), L('straight', 'tunnel'), L('right45', 'echo'), L('straight', 'echo'), L('straight', 'echo'), L('straight', 'hype'), L('straight', 'hype'),
  // drop B
  L('jump'), L('booster'), L('wallride'), L('wallride'), L('left90'), L('right90'), L('gauntlet'), L('jump'), L('straight'), L('hillup'), L('hilldown'), L('booster'),
  // outro
  L('straight'), L('straight'), L('straight'), L('straight', 'echo'), L('straight', 'echo'), L('straight', 'echo'),
];

