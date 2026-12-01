import { afterEach, describe, expect, it, vi } from 'vitest';
import './registerLearnElements';

function mount() {
  document.body.innerHTML = `<step-through>
    <img src="a.svg" alt="First"><img src="b.svg" alt="Second"><img src="c.svg" alt="Third">
  </step-through>`;
  const element = document.querySelector('step-through') as HTMLElement;
  const shown = () => [...element.querySelectorAll('img')].filter((img) => !img.hidden).map((img) => img.alt);
  const press = (label: string) =>
    [...element.querySelectorAll('button')].find((button) => button.textContent === label)?.click();
  return { element, shown, press };
}

describe('step-through', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('shows one picture at a time with its caption, and steps either way', () => {
    const { element, shown, press } = mount();
    expect(shown()).toEqual(['First']);
    press('Back');
    expect(shown()).toEqual(['Third']);
    press('Next');
    expect(element.querySelector('p')?.textContent).toBe('Step 1 of 3: First');
  });

  it('plays through to the last step, and can be paused', () => {
    vi.useFakeTimers();
    const { shown, press } = mount();
    press('Play');
    expect(shown()).toEqual(['Second']);
    press('Pause');
    vi.advanceTimersByTime(10_000);
    expect(shown()).toEqual(['Second']);
    press('Play');
    vi.advanceTimersByTime(10_000);
    expect(shown()).toEqual(['Third']);
    press('Play');
    expect(shown()).toEqual(['First']);
  });
});
