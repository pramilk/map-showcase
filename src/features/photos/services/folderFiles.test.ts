import { describe, expect, it, vi } from 'vitest';
import { filesIn } from './folderFiles';

const file = (name: string) => ({ kind: 'file' as const, getFile: async () => new File(['x'], name) });
const folder = (...entries: unknown[]) => ({
  kind: 'directory' as const,
  values: async function* () {
    yield* entries as never[];
  },
});

describe('filesIn', () => {
  it('finds the files in a folder and in the folders inside it', async () => {
    const found = await filesIn(
      folder(file('a.jpg'), folder(file('b.jpg'), folder(file('c.jpg'))), file('d.txt')) as never,
    );
    expect(found.map((one) => one.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.txt']);
  });

  it('says how many it has found, and the total at the end', async () => {
    const counts = vi.fn();
    const many = Array.from({ length: 60 }, (_, index) => file(`${index}.jpg`));
    await filesIn(folder(...many) as never, counts);
    expect(counts.mock.calls.map(([count]) => count)).toEqual([25, 50, 60]);
  });

  it('stops when it is cancelled', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(filesIn(folder(file('a.jpg')) as never, () => undefined, stop.signal)).rejects.toThrow();
  });
});
