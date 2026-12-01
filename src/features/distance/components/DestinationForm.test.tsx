import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DestinationForm } from './DestinationForm';

const go = (distance: string, bearing: string) => {
  fireEvent.change(screen.getByLabelText('Distance, km'), { target: { value: distance } });
  fireEvent.change(screen.getByLabelText('Bearing, degrees'), { target: { value: bearing } });
  fireEvent.click(screen.getByRole('button', { name: 'Go' }));
};

describe('DestinationForm', () => {
  afterEach(cleanup);

  it('adds the point that far along the bearing, and says when it cannot', () => {
    const onAdd = vi.fn();
    render(<DestinationForm from={{ lat: 0, lon: 0 }} unit="km" onAdd={onAdd} />);
    go('', '90');
    expect(screen.getByRole('alert')).toBeTruthy();
    go('111.319', '90');
    expect(onAdd.mock.lastCall?.[0].lat).toBeCloseTo(0, 6);
    expect(onAdd.mock.lastCall?.[0].lon).toBeCloseTo(1, 3);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not offered without a place to start from', () => {
    render(<DestinationForm from={undefined} unit="mi" onAdd={vi.fn()} />);
    expect(screen.queryByText('Go a distance on a bearing')).toBeNull();
  });
});
