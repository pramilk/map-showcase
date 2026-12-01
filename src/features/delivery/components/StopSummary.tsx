import type { ReactNode } from 'react';

export interface RowTag {
  text: string;
  /** Draws attention: late, or not on the route. */
  warning?: boolean;
  /** Shown as a filled label with a flag. */
  priority?: boolean;
}

interface Props {
  name: string;
  tags: readonly RowTag[];
  /** The arrival time, once planned. */
  time?: string | undefined;
  /** After the notes, such as a sign that the row opens. */
  trailing?: ReactNode;
}

/**
 * What a stop's row says. The name has the row's whole width, as names and addresses are long; when it is reached and
 * the notes follow underneath.
 */
export function StopSummary({ name, tags, time, trailing }: Props) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="line-clamp-2 leading-snug font-medium break-words" title={name}>
        {name}
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted tabular-nums">
        {time && <span className="font-bold text-ink">{time}</span>}
        {tags.map((tag) =>
          tag.priority ? (
            <span
              key={tag.text}
              className="rounded-md bg-priority px-1.5 py-0.5 text-[0.68rem] font-bold tracking-wide text-white uppercase dark:text-[#0d1a15]"
            >
              ⚑ {tag.text}
            </span>
          ) : (
            <span key={tag.text} className={tag.warning ? 'font-semibold text-route' : undefined}>
              {tag.text}
            </span>
          ),
        )}
        {trailing}
      </span>
    </span>
  );
}
