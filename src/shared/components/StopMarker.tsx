/** The marker beside a place in a list, matching its pin on the map: round, or a purple square for a priority. */
export function StopMarker({ label, priority = false }: { label: string | number; priority?: boolean }) {
  return (
    <span
      className={`flex size-6.5 shrink-0 items-center justify-center text-xs font-semibold text-white tabular-nums ${priority ? 'rounded-md bg-priority dark:text-[#22062b]' : 'rounded-full bg-route'}`}
    >
      {label}
    </span>
  );
}
