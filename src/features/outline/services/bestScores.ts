// The best score at each level, kept in this browser and nowhere else.
const PREFIX = 'outline-best:';

/** The best score kept for a level, or null if there is none or storage is not to be had. */
export function readBest(key: string): number | null {
  try {
    const value = Number(window.localStorage.getItem(PREFIX + key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeBest(key: string, score: number): void {
  try {
    window.localStorage.setItem(PREFIX + key, String(score));
  } catch {
    // Not kept: the game goes on.
  }
}
