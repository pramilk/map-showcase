// <step-through> shows the pictures inside it one at a time, with each picture's alt text as its caption. Without
// JavaScript they simply follow one another, so nothing is hidden from readers or search engines.

const SECONDS_PER_STEP = 2.4;

export class StepThrough extends HTMLElement {
  #pictures: HTMLImageElement[] = [];
  #at = 0;
  #timer: ReturnType<typeof setInterval> | undefined;
  readonly #caption = document.createElement('p');
  readonly #play = document.createElement('button');

  connectedCallback(): void {
    this.#pictures = [...this.querySelectorAll('img')];
    if (this.#pictures.length < 2) return;
    const button = (label: string, act: () => void, element = document.createElement('button')) => {
      element.type = 'button';
      element.textContent = label;
      element.className = 'min-h-11 rounded-lg border border-line px-4 text-sm font-semibold';
      element.addEventListener('click', act);
      return element;
    };
    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap gap-2';
    bar.append(
      button('Play', () => this.#toggle(), this.#play),
      button('Back', () => this.#step(-1)),
      button('Next', () => this.#step(1)),
    );
    this.#caption.className = 'text-sm text-muted';
    this.#caption.setAttribute('aria-live', 'polite');
    this.className = 'mt-5 flex flex-col gap-3';
    this.replaceChildren(...this.#pictures, this.#caption, bar);
    this.#show(0);
  }

  disconnectedCallback(): void {
    this.#stop();
  }

  #show(index: number): void {
    const count = this.#pictures.length;
    this.#at = (index + count) % count;
    this.#pictures.forEach((picture, i) => {
      picture.hidden = i !== this.#at;
    });
    this.#caption.textContent = `Step ${this.#at + 1} of ${count}: ${this.#pictures[this.#at]?.alt ?? ''}`;
  }

  #step(by: number): void {
    this.#stop();
    this.#show(this.#at + by);
  }

  /** Plays once through to the last step; nothing moves until asked. */
  #toggle(): void {
    if (this.#timer !== undefined) {
      this.#stop();
      return;
    }
    const last = this.#pictures.length - 1;
    this.#show(this.#at === last ? 0 : this.#at + 1);
    if (this.#at === last) return;
    this.#play.textContent = 'Pause';
    this.#timer = setInterval(() => {
      this.#show(this.#at + 1);
      if (this.#at === last) this.#stop();
    }, SECONDS_PER_STEP * 1000);
  }

  #stop(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#play.textContent = 'Play';
  }
}
