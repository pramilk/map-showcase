interface Props {
  /** What is being done, such as "Finding the way, part 1 of 3". */
  label: string;
  seconds: number;
  done: number;
  total: number;
}

/** Progress and elapsed time of a long job. */
export function ProgressStatus({ label, seconds, done, total }: Props) {
  return (
    <div role="status" className="flex flex-col gap-1.5 text-sm text-muted">
      <span className="tabular-nums">
        {label} · {seconds} s
      </span>
      <progress className="h-1.5 w-full accent-accent" max={total} value={done || undefined} />
    </div>
  );
}
