import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reverser } from './Reverser';
import { useAddressNames } from './useAddressNames';

const A = { lat: 47.6, lon: -122.3 };
const B = { lat: 47.7, lon: -122.4 };
const settle = () => act(() => vi.advanceTimersByTimeAsync(1000));

describe('useAddressNames', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('names each point once things pause, and asks about a point only once', async () => {
    const addressAt = vi.fn(async ({ lat }: { lat: number }) => `${lat} Main St`);
    const reverser: Reverser = { addressAt };
    const { result, rerender } = renderHook(({ points }) => useAddressNames(points, reverser), {
      initialProps: { points: [A] },
    });
    expect(result.current.size).toBe(0);
    await settle();
    expect(result.current.get('47.60000,-122.30000')).toBe('47.6 Main St');
    rerender({ points: [A, B] });
    await settle();
    expect(addressAt).toHaveBeenCalledTimes(2);
    expect(result.current.size).toBe(2);
  });

  it('does not ask while a point is still being moved, and forgets one that is gone', async () => {
    const addressAt = vi.fn(async () => '1 Main St');
    const { result, rerender } = renderHook(({ points }) => useAddressNames(points, { addressAt }), {
      initialProps: { points: [A] },
    });
    await act(() => vi.advanceTimersByTimeAsync(300));
    rerender({ points: [B] });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(addressAt).not.toHaveBeenCalled();
    await settle();
    expect(addressAt).toHaveBeenCalledExactlyOnceWith(B);
    rerender({ points: [] });
    expect(result.current.size).toBe(0);
  });

  it('leaves a point without an address as it is', async () => {
    const { result } = renderHook(() => useAddressNames([A], { addressAt: async () => null }));
    await settle();
    expect(result.current.size).toBe(0);
  });
});
