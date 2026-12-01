/** The round marker beside a place in a list, matching its pin on the map. */
export function StopMarker({ label }: { label: string | number }) {
  return (
    <span className="flex size-6.5 shrink-0 items-center justify-center rounded-full bg-route text-xs font-semibold text-white tabular-nums">
      {label}
    </span>
  );
}
