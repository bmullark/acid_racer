import { toast } from '../ui/toast.js';
import { encodeChallenge, challengeLink } from '../share/challenge.js';
import { courseShareCode } from '../race/course.js';

/**
 * Build a challenge link for a course and copy it. A library track travels as its id; a builder
 * track as its share code. `time` (ms) and `character` are optional ("beat my time").
 */
export function challengeLinkFor(course, { character, timeMs, host = 'A FRIEND' } = {}) {
  const base = course.id === 'builder' ? { race: courseShareCode(course) } : { songId: course.id };
  return challengeLink(window.location, encodeChallenge({ ...base, host, character, timeMs }));
}

export async function copyChallengeLink(app, course, options = {}) {
  const link = challengeLinkFor(course, { host: app.playerName || 'A FRIEND', ...options });
  try { await navigator.clipboard.writeText(link); toast('Challenge link copied: send it to a friend', 3200); }
  catch (e) { prompt('Copy this link and send it to a friend:', link); }
}
