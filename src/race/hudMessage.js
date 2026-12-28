/** Messages that must be seen: a pill's shout and bad news. An ordinary one (a boost, a trick) never replaces them. */
export const IMPORTANT = 1;

/** The one big line in the middle of the HUD: what it says, for how long, and what may replace it. */
export class HudMessage {
  constructor() { this.clear(); }

  clear() { this.line = ''; this.seconds = 0; this.priority = 0; }

  /** Say something, unless a more important line is still up. */
  show(text, seconds, priority = 0) {
    if (this.seconds > 0 && priority < this.priority) return;
    Object.assign(this, { line: text, seconds, priority });
  }

  update(dt) { this.seconds = Math.max(0, this.seconds - dt); }

  get text() { return this.seconds > 0 ? this.line : ''; }
}
