import { afterEach, describe, expect, it, vi } from 'vitest';
import { readTilePixels } from '../../../shared/terrain/readTilePixels';
import './registerLearnElements';

vi.mock('../../../shared/terrain/readTilePixels', () => ({ readTilePixels: vi.fn() }));

function mount() {
  document.body.innerHTML = '<terrain-sample><img src="/tile.png" alt="A tile"></terrain-sample>';
  const element = document.querySelector('terrain-sample') as HTMLElement;
  const picture = element.querySelector('img') as HTMLImageElement;
  picture.getBoundingClientRect = () => ({ left: 0, top: 0, width: 512, height: 512 }) as DOMRect;
  const point = (x: number, y: number) =>
    picture.dispatchEvent(new MouseEvent('pointerdown', { clientX: x, clientY: y }));
  const readout = () => element.querySelector('p')?.textContent;
  return { point, readout };
}

describe('terrain-sample', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.mocked(readTilePixels).mockReset();
  });

  it('reads the colour and height of the pixel pointed at, loading the tile once', async () => {
    const pixels = new Uint8ClampedArray(256 * 256 * 4);
    pixels.set([131, 232, 0, 255], (10 * 256 + 20) * 4);
    vi.mocked(readTilePixels).mockResolvedValue(pixels);
    const { point, readout } = mount();
    expect(readTilePixels).not.toHaveBeenCalled();
    point(41, 21);
    await vi.waitFor(() => expect(readout()).toBe('Pixel 20, 10: red 131, green 232, blue 0 → 1,000 m (3,281 ft)'));
    point(9999, -5);
    await vi.waitFor(() => expect(readout()).toContain('Pixel 255, 0:'));
    expect(readTilePixels).toHaveBeenCalledTimes(1);
  });

  it('says so when the pixels cannot be read', async () => {
    vi.mocked(readTilePixels).mockRejectedValue(new Error('no canvas'));
    const { point, readout } = mount();
    point(0, 0);
    await vi.waitFor(() => expect(readout()).toContain('could not be read'));
  });
});
