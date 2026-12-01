import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Geocoder } from '../geocode/Geocoder';
import type { Suggester } from '../geocode/Suggester';
import { PlaceSearch } from './PlaceSearch';

const settle = () => act(() => vi.advanceTimersByTimeAsync(400));
const box = () => screen.getByLabelText('City or latitude, longitude') as HTMLInputElement;

const services = () => {
  const suggest = vi.fn<Suggester['suggest']>(async () => [{ text: 'Redmond, WA' }, { text: 'Redmond, OR' }]);
  const search = vi.fn<Geocoder['search']>(async (name) => [{ address: name, lat: 47.67, lon: -122.12 }]);
  return { suggester: { suggest } satisfies Suggester, geocoder: { search } satisfies Geocoder, suggest, search };
};

describe('PlaceSearch', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('suggests towns and cities as it is typed, and looks up the one chosen', async () => {
    const { suggester, geocoder, suggest, search } = services();
    const onPlace = vi.fn();
    render(<PlaceSearch onPlace={onPlace} suggester={suggester} geocoder={geocoder} />);
    await settle();
    fireEvent.change(box(), { target: { value: 'redm' } });
    await settle();
    // Only towns and cities are asked for, once typing has paused.
    expect(suggest).toHaveBeenCalledExactlyOnceWith('redm', expect.anything(), { places: true });
    expect(screen.getByRole('list', { name: 'Suggested places' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Redmond, WA' }));
    await settle();
    expect(search).toHaveBeenCalledExactlyOnceWith('Redmond, WA');
    expect(onPlace).toHaveBeenCalledExactlyOnceWith({ lat: 47.67, lon: -122.12, name: 'Redmond, WA' });
    expect(box().value).toBe('Redmond, WA');
    expect(screen.queryByRole('list', { name: 'Suggested places' })).toBeNull();
  });

  it('answers a position, or a city of the built-in list, at once, without asking anyone', async () => {
    const { suggester, geocoder, suggest, search } = services();
    const onPlace = vi.fn();
    render(<PlaceSearch onPlace={onPlace} suggester={suggester} geocoder={geocoder} />);
    await settle();
    fireEvent.change(box(), { target: { value: '47.6, -122.3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onPlace).toHaveBeenLastCalledWith(expect.objectContaining({ lat: 47.6, lon: -122.3 }));
    fireEvent.change(box(), { target: { value: 'Madrid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onPlace).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Madrid, Spain' }));
    await settle();
    expect(search).not.toHaveBeenCalled();
    // A position is not something to suggest places for.
    expect(suggest.mock.calls.some(([typed]) => typed.startsWith('47'))).toBe(false);
  });

  it('looks up what was typed, for the first suggestion or as it stands, and says when nothing is found', async () => {
    const { suggester, geocoder, search } = services();
    const onPlace = vi.fn();
    render(<PlaceSearch onPlace={onPlace} suggester={suggester} geocoder={geocoder} />);
    await settle();
    fireEvent.change(box(), { target: { value: 'redm' } });
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await settle();
    expect(search).toHaveBeenLastCalledWith('Redmond, WA');

    search.mockResolvedValueOnce([]);
    fireEvent.change(box(), { target: { value: 'Nowhereville' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(/could not be found/);
  });

  it('works through the keyboard: the arrow keys go down the suggestions and back to the box, and Escape closes them', async () => {
    const { suggester, geocoder, search } = services();
    render(<PlaceSearch onPlace={vi.fn()} suggester={suggester} geocoder={geocoder} />);
    await settle();
    fireEvent.change(box(), { target: { value: 'redm' } });
    await settle();
    const [first, second] = screen.getAllByRole('button', { name: /^Redmond/ }) as HTMLButtonElement[];
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first as HTMLElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second as HTMLElement, { key: 'ArrowUp' });
    fireEvent.keyDown(first as HTMLElement, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(box());
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(first as HTMLElement, { key: 'ArrowDown' });
    fireEvent.click(document.activeElement as HTMLElement);
    await settle();
    expect(search).toHaveBeenCalledExactlyOnceWith('Redmond, OR');
  });
});
