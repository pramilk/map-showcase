/** Longest run of stops moved in one change. */
const LONGEST_RUN = 3;

/**
 * Writes into `to` a copy of `from` changed a little at random: a short run moved (perhaps turned round), a stretch
 * reversed, or two stops swapped. Needs at least two stops, and arrays of equal length. Allocates nothing.
 */
export function randomChange(from: readonly number[], to: number[], random: () => number): void {
  const n = from.length;
  const pick = (count: number) => Math.floor(random() * count);
  for (let i = 0; i < n; i++) to[i] = from[i]!;
  const kind = random();
  if (kind < 0.5) {
    const length = 1 + pick(Math.min(LONGEST_RUN, n - 1));
    const start = pick(n - length + 1);
    // Another place to put it, counted among the other stops.
    let target = pick(n - length);
    if (target >= start) target++;
    const turned = random() < 0.5;
    for (let i = start; i < target; i++) to[i] = from[i + length]!;
    for (let i = target; i < start; i++) to[i + length] = from[i]!;
    for (let i = 0; i < length; i++) to[target + i] = from[start + (turned ? length - 1 - i : i)]!;
    return;
  }
  const a = pick(n);
  let b = pick(n - 1);
  if (b >= a) b++;
  const [low, high] = a < b ? [a, b] : [b, a];
  if (kind < 0.8) {
    for (let i = low; i <= high; i++) to[i] = from[low + high - i]!;
  } else {
    to[low] = from[high]!;
    to[high] = from[low]!;
  }
}
