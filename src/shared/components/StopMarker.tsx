interface Props {
  label?: string | number;
  priority?: boolean;
  /** The place a run sets off from: a house, not a number. */
  start?: boolean;
}

/**
 * The marker beside a place in a list, matching its pin on the map: round and orange for a stop, a green square for a
 * priority, and a deep blue disc with a house for the start.
 */
export function StopMarker({ label, priority = false, start = false }: Props) {
  const shape = start
    ? 'rounded-full bg-[#1f3a5f]'
    : priority
      ? 'rounded-md bg-priority dark:text-[#0d1a15]'
      : 'rounded-full bg-route';
  return (
    <span
      className={`flex size-6.5 shrink-0 items-center justify-center text-xs font-semibold text-white tabular-nums ${shape}`}
    >
      {start ? (
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="currentColor">
          <path d="M10 2.5 18 10h-2.5v7h-11v-7H2z" />
          <path d="M8.5 17v-4.5h3V17z" fill="#1f3a5f" />
        </svg>
      ) : (
        label
      )}
      {start && <span className="sr-only">Start</span>}
    </span>
  );
}
