import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SliderField } from './SliderField';

describe('SliderField', () => {
  afterEach(cleanup);

  it('shows the value, fills the track up to it, and reports a new one', () => {
    const onChange = vi.fn();
    render(
      <SliderField
        label="Longest walk"
        name="Longest walk in minutes"
        valueText="15 min"
        min={5}
        max={60}
        step={5}
        value={15}
        onChange={onChange}
        ends={['5 min', '60 min']}
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Longest walk in minutes' });
    expect(slider.getAttribute('aria-valuetext')).toBe('15 min');
    expect(slider.style.getPropertyValue('--fill')).toBe('18.18%');
    expect(screen.getByText('60 min')).toBeTruthy();
    fireEvent.change(slider, { target: { value: '45' } });
    expect(onChange).toHaveBeenCalledWith(45);
  });
});
