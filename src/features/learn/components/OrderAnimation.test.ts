import { afterEach, describe, expect, it, vi } from 'vitest';
import './registerLearnElements';

describe('order-animation', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('shows the finished route at rest and replays from the order entered', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => frames.push(step));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const element = document.createElement('order-animation');
    document.body.append(element);
    const status = () => element.querySelector('p')?.textContent;
    expect(status()).toMatch(/^Finished: length \d+, from \d+/);

    element.querySelector('button')?.click();
    frames[0]?.(performance.now() + 100);
    expect(status()).toMatch(/changes tried · length \d+ · temperature \d+/);

    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    element.querySelector('button')?.click();
    expect(status()).toContain('Finished');
  });
});
