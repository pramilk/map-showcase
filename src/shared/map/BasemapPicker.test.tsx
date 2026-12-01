import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BasemapPicker } from './BasemapPicker';

describe('BasemapPicker', () => {
  afterEach(cleanup);

  it('opens, picks a style, stays open and closes on Escape or an outside click', () => {
    const onChange = vi.fn();
    render(<BasemapPicker value="bright" onChange={onChange} />);
    const toggle = screen.getByRole('button', { name: 'Map style' });
    expect(screen.queryByRole('radio')).toBeNull();

    fireEvent.click(toggle);
    expect((screen.getByRole('radio', { name: 'Bright' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Fiord' }));
    expect(onChange).toHaveBeenCalledWith('fiord');
    expect(screen.getAllByRole('radio')).toHaveLength(4);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('radio')).toBeNull();

    fireEvent.click(toggle);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
