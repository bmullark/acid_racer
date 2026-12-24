import { clamp } from '../util/math.js';

const MIN_SPAN = 4;            // seconds: as close as you can zoom in
const REVEAL_MARGIN = 0.15;    // keep a revealed piece this far (of the span) from the edges

/** The stretch of the song the timeline shows, in seconds. Opens on the whole song. Pure: no DOM. */
export class TimelineWindow {
  constructor() { this.duration = 0; this.start = 0; this.span = 0; }

  get end() { return this.start + this.span; }
  get whole() { return this.span >= this.duration; }

  /** A different song length starts again at `span` seconds (the whole song by default). */
  fit(duration, span = duration) {
    if (duration === this.duration) return;
    this.duration = duration;
    this.show(0, span);
  }

  show(start, span = this.span) {
    this.span = clamp(span, Math.min(MIN_SPAN, this.duration), this.duration);
    this.start = clamp(start, 0, this.duration - this.span);
  }

  toX(t, width) { return ((t - this.start) / this.span) * width; }
  toTime(x, width) { return this.start + (x / width) * this.span; }

  /** Zoom by `scale` (over 1 = closer), keeping the time under x still. */
  zoomAt(x, width, scale) {
    const t = this.toTime(x, width);
    this.show(t - (x / width) * clamp(this.span / scale, Math.min(MIN_SPAN, this.duration), this.duration), this.span / scale);
  }

  /** Slide just far enough that t0..t1 is comfortably in view. */
  reveal(t0, t1 = t0) {
    const margin = this.span * REVEAL_MARGIN;
    if (t0 < this.start + margin) this.show(t0 - margin);
    else if (t1 > this.end - margin) this.show(t1 + margin - this.span);
  }
}
