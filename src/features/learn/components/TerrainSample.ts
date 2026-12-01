// <terrain-sample> around a picture of a terrain tile: point at a pixel to see its colour and the height it holds.
// Without JavaScript the picture is simply shown.
import { readTilePixels } from '../../../shared/terrain/readTilePixels';
import { TERRAIN_TILE_SIZE, terrariumHeight } from '../../../shared/terrain/terrarium';

const FEET_PER_METRE = 3.28084;

export class TerrainSample extends HTMLElement {
  #pixels: Promise<Uint8ClampedArray> | undefined;
  readonly #readout = document.createElement('p');
  readonly #marker = document.createElement('span');

  connectedCallback(): void {
    const picture = this.querySelector('img');
    if (!picture || this.#readout.isConnected) return;
    const frame = document.createElement('div');
    frame.className = 'relative cursor-crosshair';
    frame.style.touchAction = 'manipulation';
    this.#marker.className = 'pointer-events-none absolute size-3.5 rounded-full border-2';
    this.#marker.style.cssText = 'border-color:#fff;box-shadow:0 0 0 1px #000;transform:translate(-50%,-50%)';
    this.#marker.hidden = true;
    frame.append(picture, this.#marker);
    this.#readout.className = 'mt-2 text-sm text-muted tabular-nums';
    this.#readout.setAttribute('aria-live', 'polite');
    this.#readout.textContent = 'Point at or tap the tile to read a pixel.';
    this.className = 'block';
    this.replaceChildren(frame, this.#readout);

    const read = (event: PointerEvent) => void this.#read(picture, event);
    picture.addEventListener('pointermove', read);
    picture.addEventListener('pointerdown', read);
  }

  async #read(picture: HTMLImageElement, { clientX, clientY }: PointerEvent): Promise<void> {
    const box = picture.getBoundingClientRect();
    const within = (value: number) => Math.min(TERRAIN_TILE_SIZE - 1, Math.max(0, Math.floor(value)));
    const column = within(((clientX - box.left) / box.width) * TERRAIN_TILE_SIZE);
    const row = within(((clientY - box.top) / box.height) * TERRAIN_TILE_SIZE);
    this.#marker.hidden = false;
    this.#marker.style.left = `${((column + 0.5) / TERRAIN_TILE_SIZE) * 100}%`;
    this.#marker.style.top = `${((row + 0.5) / TERRAIN_TILE_SIZE) * 100}%`;
    try {
      // Read when first asked for, so that merely reading the article downloads nothing more.
      this.#pixels ??= readTilePixels(picture.src);
      const pixels = await this.#pixels;
      const [red, green, blue] = pixels.subarray((row * TERRAIN_TILE_SIZE + column) * 4);
      const metres = terrariumHeight(pixels, column, row);
      const number = (value: number) => Math.round(value).toLocaleString('en-US');
      this.#readout.textContent = `Pixel ${column}, ${row}: red ${red}, green ${green}, blue ${blue} → ${number(metres)} m (${number(metres * FEET_PER_METRE)} ft)`;
    } catch {
      this.#pixels = undefined;
      this.#readout.textContent = 'The pixels could not be read in this browser.';
    }
  }
}
