import type { VehicleKind } from '../domain/transitDay';

const BASE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function WalkIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <circle cx="13" cy="4" r="1.8" />
      <path d="m9.5 21 2.2-6.2 2.8 2.7V21M8 12.2l1.6-4.4 3.3-.9 2.4 3.2 2.7 1.2M11.7 14.8l1.2-7.9" />
    </svg>
  );
}

function Bus({ className }: { className: string }) {
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <rect x="5" y="3" width="14" height="15" rx="3" />
      <path d="M5 11h14M8 21v-3M16 21v-3M8.5 14.5h.01M15.5 14.5h.01M9 6.5h6" />
    </svg>
  );
}

function Train({ className }: { className: string }) {
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <rect x="6" y="3" width="12" height="14" rx="3.5" />
      <path d="M6 10.5h12M9.5 13.8h.01M14.5 13.8h.01M8.5 21l2-3.5M15.5 21l-2-3.5M10 6h4" />
    </svg>
  );
}

function Ferry({ className }: { className: string }) {
  return (
    <svg {...BASE} className={className} aria-hidden="true">
      <path d="M3 19c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M5 15.5 4 12h16l-1.5 3.5M7 12V8h10v4M10 8V5h4v3" />
    </svg>
  );
}

/** The icon for a kind of vehicle. */
export function VehicleIcon({ kind, className = 'size-4' }: { kind: VehicleKind; className?: string }) {
  if (kind === 'ferry') return <Ferry className={className} />;
  if (kind === 'bus' || kind === 'trolleybus') return <Bus className={className} />;
  return <Train className={className} />;
}

/** What riders call a kind of vehicle. */
export const VEHICLE_NAMES: Record<VehicleKind, string> = {
  tram: 'Light rail',
  subway: 'Subway',
  rail: 'Train',
  bus: 'Bus',
  ferry: 'Ferry',
  cable: 'Cable car',
  gondola: 'Gondola',
  funicular: 'Funicular',
  trolleybus: 'Trolleybus',
  monorail: 'Monorail',
};
