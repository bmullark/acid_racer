/**
 * A league: race every course in turn, points for each finishing position, highest total wins.
 * Pure bookkeeping (no DOM). Racers are identified by character id.
 */
export const POINTS = [10, 7, 5, 3, 2, 1];

export class League {
  /** @param {string[]} courseIds the races, in order  @param {string[]} racerIds everyone in the field */
  constructor(courseIds, racerIds) {
    this.courseIds = courseIds;
    this.round = 0;                                              // index of the race about to be run
    this.totals = Object.fromEntries(racerIds.map((id) => [id, 0]));
    this.history = [];                                           // [{ courseId, order: [racerId...] }]
  }

  get courseId() { return this.courseIds[this.round]; }
  get done() { return this.round >= this.courseIds.length; }
  get raceNumber() { return Math.min(this.round + 1, this.courseIds.length); }

  /** Record a finished race. `order` lists racer ids from first to last (DNFs at the end). */
  record(order) {
    order.forEach((id, i) => { this.totals[id] = (this.totals[id] || 0) + (POINTS[i] ?? 0); });
    this.history.push({ courseId: this.courseId, order });
    this.round++;
  }

  /** [{ id, points, wins }] best first; ties go to the most wins, then the better latest finish. */
  standings() {
    const wins = (id) => this.history.filter((h) => h.order[0] === id).length;
    const last = (id) => (this.history.length ? this.history[this.history.length - 1].order.indexOf(id) : 0);
    return Object.entries(this.totals)
      .map(([id, points]) => ({ id, points, wins: wins(id) }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins || last(a.id) - last(b.id));
  }
}
