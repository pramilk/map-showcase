import { afterEach, describe, expect, it, vi } from 'vitest';
import './registerLearnElements';

function mount(algorithm: string) {
  const element = document.createElement('search-animation');
  element.setAttribute('algorithm', algorithm);
  document.body.append(element);
  return element;
}

describe('search-animation', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('shows the finished search at rest', () => {
    const element = mount('astar');
    expect(element.querySelector('button')?.textContent).toBe('Play A*');
    expect(element.querySelector('p')?.textContent).toMatch(/cells explored, route of \d+ steps/);
  });

  it('replays from the start, and jumps to the end when motion is reduced', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => frames.push(step));
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const element = mount('unknown');
    element.querySelector('button')?.click();
    frames[0]?.(performance.now() + 100);
    expect(element.querySelector('p')?.textContent).toMatch(/^\d+ cells explored$/);

    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    element.querySelector('button')?.click();
    expect(element.querySelector('p')?.textContent).toContain('route of');
  });
});
