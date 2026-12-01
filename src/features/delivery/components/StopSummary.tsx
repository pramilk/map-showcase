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
}

/** What a stop's row says: its name, its notes and when it is reached. */
export function StopSummary({ name, tags, time }: Props) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 font-medium break-words">{name}</span>
        {tags.length > 0 && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted tabular-nums">
            {tags.map((tag) =>
              tag.priority ? (
                <span
                  key={tag.text}
                  className="rounded-md bg-priority px-1.5 py-0.5 text-[0.68rem] font-bold tracking-wide text-white uppercase dark:text-[#22062b]"
                >
                  ⚑ {tag.text}
                </span>
              ) : (
                <span key={tag.text} className={tag.warning ? 'font-semibold text-route' : undefined}>
                  {tag.text}
                </span>
              ),
            )}
          </span>
        )}
      </span>
      {time && <span className="shrink-0 font-semibold tabular-nums">{time}</span>}
    </>
  );
}
