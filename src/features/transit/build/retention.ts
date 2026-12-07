// Which uploaded files are still needed. A region's manifest names the files of one build. The upload keeps the build
// before it as well, for pages that are still open, and deletes those of the one before that.

/** The files a manifest names, or null where it is not a manifest: it comes from a bucket, so it is checked. */
export function manifestFiles(value: unknown): Set<string> | null {
  if (typeof value !== 'object' || value === null) return null;
  const { days, fares, walk } = value as { days?: unknown; fares?: unknown; walk?: unknown };
  if (!Array.isArray(days)) return null;
  const files = new Set<string>();
  const add = (entry: unknown): boolean => {
    const file = (entry as { file?: unknown } | null)?.file;
    if (typeof file !== 'string' || !/^[\w.-]+$/.test(file)) return false;
    files.add(file);
    return true;
  };
  if (!days.every(add)) return null;
  if (fares !== undefined && !add(fares)) return null;
  if (walk !== undefined && !add(walk)) return null;
  return files;
}

export function sameFiles(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((file) => b.has(file));
}

/** The files of `older` that neither of the builds to keep names. */
export function staleFiles(older: ReadonlySet<string>, ...keep: ReadonlySet<string>[]): string[] {
  return [...older].filter((file) => !keep.some((kept) => kept.has(file)));
}
