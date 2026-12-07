import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Journey } from '../domain/journeys';
import { JourneyList } from './JourneyList';

afterEach(cleanup);

const STOP = { name: 'Westlake', lat: 47.61, lon: -122.34 };

function journey(depart: number): Journey {
  return {
    depart,
    arrive: depart + 1200,
    legs: [
      { kind: 'walk', from: null, to: STOP, depart, arrive: depart + 300 },
      {
        kind: 'ride',
        routeIndex: 0,
        route: '14',
        description: '',
        vehicle: 'bus',
        color: '#f5a800',
        textColor: '#000000',
        agency: 'Metro',
        headsign: 'Downtown',
        from: STOP,
        to: { ...STOP, name: 'Pine St' },
        depart: depart + 300,
        arrive: depart + 1200,
        path: [],
        stops: 3,
        between: [],
      },
    ],
  };
}

describe('JourneyList', () => {
  const journeys = [journey(8 * 3600), journey(8 * 3600 + 900)];

  it('folds the steps of the chosen option when it is pressed again, and opens them on another press', () => {
    const onChoose = vi.fn();
    render(<JourneyList journeys={journeys} chosen={0} onChoose={onChoose} />);
    const [first] = screen.getAllByRole('button');
    if (!first) throw new Error('no option');
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/Bus towards Downtown/)).toBeTruthy();

    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText(/Bus towards Downtown/)).toBeNull();
    expect(onChoose).not.toHaveBeenCalled();

    fireEvent.click(first);
    expect(screen.getByText(/Bus towards Downtown/)).toBeTruthy();
  });

  it('chooses another option when it is pressed', () => {
    const onChoose = vi.fn();
    render(<JourneyList journeys={journeys} chosen={0} onChoose={onChoose} />);
    const second = screen.getAllByRole('button')[1];
    if (!second) throw new Error('no second option');
    fireEvent.click(second);
    expect(onChoose).toHaveBeenCalledWith(1);
  });
});
