// The small drawings of the Disputed borders panel, in the colour of the text round them.
import type { ReactNode } from 'react';

function Icon({ className = 'size-4.5', children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const GlobeIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <circle cx="10" cy="10" r="7.25" />
    <path d="M2.75 10h14.5M10 2.75c2.3 2 3.4 4.4 3.4 7.25s-1.1 5.25-3.4 7.25C7.7 15.25 6.6 12.85 6.6 10S7.7 4.75 10 2.75Z" />
  </Icon>
);

export const SearchIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <circle cx="8.75" cy="8.75" r="5.25" />
    <path d="m12.75 12.75 4 4" />
  </Icon>
);

export const ChevronIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="m5 8 5 5 5-5" />
  </Icon>
);

export const ArrowIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M4.5 10h11M11 5.5 15.5 10 11 14.5" />
  </Icon>
);

export const BackIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M15.5 10h-11M9 5.5 4.5 10 9 14.5" />
  </Icon>
);

export const DownloadIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M10 3.5v9M6.25 9 10 12.75 13.75 9M4 16h12" />
  </Icon>
);
