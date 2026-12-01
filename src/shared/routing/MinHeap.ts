/** One frontier entry of a search. */
export interface Frontier {
  /** What the heap is ordered by: the cost so far, plus any estimate of what is left. */
  seconds: number;
  /** Seconds actually spent getting here. */
  cost: number;
  node: number;
  metres: number;
  /** Bearing on arrival; -1 at the origin. */
  bearing: number;
  motorway: boolean;
  /** Key of the edge arrived by; -1 at the origin. */
  edge: number;
}

/**
 * Binary min-heap on `seconds`. Entries live in parallel arrays and only their slot numbers are sifted, so a search
 * allocates no object per road. One instance serves one search.
 */
export class MinHeap {
  readonly #seconds: number[] = [];
  readonly #slots: number[] = [];
  readonly #node: number[] = [];
  readonly #metres: number[] = [];
  readonly #bearing: number[] = [];
  readonly #motorway: boolean[] = [];
  readonly #edge: number[] = [];
  readonly #cost: number[] = [];
  readonly #top: Frontier = { seconds: 0, cost: 0, node: 0, metres: 0, bearing: -1, motorway: false, edge: -1 };

  get size(): number {
    return this.#seconds.length;
  }

  push(
    seconds: number,
    node: number,
    metres: number,
    bearing: number,
    motorway: boolean,
    edge: number,
    cost: number = seconds,
  ): void {
    this.#cost.push(cost);
    const slot = this.#node.length;
    this.#node.push(node);
    this.#metres.push(metres);
    this.#bearing.push(bearing);
    this.#motorway.push(motorway);
    this.#edge.push(edge);
    const keys = this.#seconds;
    const slots = this.#slots;
    let i = keys.length;
    keys.push(seconds);
    slots.push(slot);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent]! <= seconds) break;
      keys[i] = keys[parent]!;
      slots[i] = slots[parent]!;
      i = parent;
    }
    keys[i] = seconds;
    slots[i] = slot;
  }

  /** The smallest entry. The returned object is reused by the next call. */
  pop(): Frontier | undefined {
    const keys = this.#seconds;
    const slots = this.#slots;
    if (keys.length === 0) return undefined;
    const top = this.#top;
    const slot = slots[0]!;
    top.seconds = keys[0]!;
    top.node = this.#node[slot]!;
    top.metres = this.#metres[slot]!;
    top.bearing = this.#bearing[slot]!;
    top.motorway = this.#motorway[slot]!;
    top.edge = this.#edge[slot]!;
    top.cost = this.#cost[slot]!;

    const lastKey = keys.pop()!;
    const lastSlot = slots.pop()!;
    const size = keys.length;
    if (size === 0) return top;
    let i = 0;
    for (;;) {
      let child = 2 * i + 1;
      if (child >= size) break;
      if (child + 1 < size && keys[child + 1]! < keys[child]!) child++;
      if (keys[child]! >= lastKey) break;
      keys[i] = keys[child]!;
      slots[i] = slots[child]!;
      i = child;
    }
    keys[i] = lastKey;
    slots[i] = lastSlot;
    return top;
  }
}
