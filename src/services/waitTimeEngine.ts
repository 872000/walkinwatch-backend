export const WAIT_TIME_WEIGHTS = {
  APPOINTMENT: 0.7,
  WALK_IN_STANDARD: 1.0,
  WALK_IN_URGENT: 1.4,
};

export const DEFAULT_MINUTES_PER_UNIT = 6;

export class WaitTimeEngine {
  public compute(queue: any[]): number {
    if (!queue.length) return 0;

    let score = 0;

    for (const item of queue) {
      if (item.sourceType === "APPOINTMENT") {
        score += WAIT_TIME_WEIGHTS.APPOINTMENT;
      } else if (item.priority === "URGENT") {
        score += WAIT_TIME_WEIGHTS.WALK_IN_URGENT;
      } else {
        score += WAIT_TIME_WEIGHTS.WALK_IN_STANDARD;
      }
    }

    return Math.round(score * DEFAULT_MINUTES_PER_UNIT);
  }
}