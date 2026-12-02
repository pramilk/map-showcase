// Reading a folder with the browser's directory picker, where it has one. Its question is "let this site view files?",
// which is what is happening; the older folder box asks to "upload", which is only its wording and alarms people.

interface Entry {
  kind: 'file' | 'directory';
  getFile?: () => Promise<File>;
  values?: () => AsyncIterable<Entry>;
}

type DirectoryPicker = (options: { mode: 'read' }) => Promise<Entry>;

/** The directory picker, if this browser has one. */
export const directoryPicker = (): DirectoryPicker | null => {
  const picker = (window as unknown as { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker;
  return typeof picker === 'function' ? picker.bind(window) : null;
};

/**
 * Every file in a folder and the folders inside it, telling how many have been found so far, and stopping, by
 * throwing, when `signal` is aborted.
 */
export async function filesIn(
  folder: Entry,
  onFound: (count: number) => void = () => undefined,
  signal?: AbortSignal,
  files: File[] = [],
): Promise<File[]> {
  for await (const entry of folder.values?.() ?? []) {
    signal?.throwIfAborted();
    if (entry.kind === 'file' && entry.getFile) {
      files.push(await entry.getFile());
      if (files.length % 25 === 0) onFound(files.length);
    } else if (entry.kind === 'directory') await filesIn(entry, onFound, signal, files);
  }
  onFound(files.length);
  return files;
}
