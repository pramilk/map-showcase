import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { newBoard } from '../domain/board';
import { seeded } from '../domain/cutting';
import type { PuzzleMaker } from '../services/makePuzzle';
import { JigsawWorkspace } from './JigsawWorkspace';

const map = vi.hoisted(() => ({ setCamera: [] as unknown[] }));

vi.mock('../../../shared/map/MapCanvas', () => ({
  MapCanvas: ({ onSurface }: { onSurface?: (surface: MapSurface) => void }) => {
    useEffect(() => {
      const unsubscribe = () => undefined;
      onSurface?.({
        fitTo: () => undefined,
        setCamera: (camera: unknown) => map.setCamera.push(camera),
        onCamera: () => unsubscribe,
        onClick: () => unsubscribe,
        onDrag: () => unsubscribe,
        capture: async () => document.createElement('canvas'),
      } as unknown as MapSurface);
    }, [onSurface]);
    return null;
  },
}));

/** A puzzle of four pieces, made with no map and no canvas. */
const maker: PuzzleMaker = async ({ onProgress, turned }) => {
  const grid = { columns: 2, rows: 2, pieces: 4 };
  onProgress(4, 4);
  return {
    board: newBoard({
      grid,
      cellWidth: 100,
      cellHeight: 80,
      table: { width: 600, height: 400 },
      random: seeded(1),
      turned,
    }),
    sprites: Array.from({ length: 4 }, () => ({
      canvas: document.createElement('canvas'),
      margin: 0,
      path: {} as Path2D,
    })),
    picture: document.createElement('canvas'),
  };
};

const start = async () => {
  render(<JigsawWorkspace maker={maker}>heading</JigsawWorkspace>);
  const make = await screen.findByRole('button', { name: 'Make the puzzle' });
  await waitFor(() => expect((make as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(make);
  await screen.findByRole('region', { name: 'Your puzzle' });
};

describe('JigsawWorkspace', () => {
  beforeEach(() => {
    map.setCamera = [];
    window.history.replaceState(null, '', '/map-jigsaw/');
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('chooses a place and a number of pieces, and keeps both in the address', async () => {
    render(<JigsawWorkspace maker={maker}>heading</JigsawWorkspace>);
    const surpriseButton = await screen.findByRole('button', { name: 'Surprise me' });
    await waitFor(() => expect((surpriseButton as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(surpriseButton);
    expect(map.setCamera).toHaveLength(1);
    expect(screen.getByText(/^Showing /)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /250/ }));
    await waitFor(() => expect(window.location.hash).toContain('n=250'));
  });

  it('makes the puzzle, counts the pieces in place and says when it is done', async () => {
    await start();
    expect(screen.getByText('of 4 in place').parentElement?.textContent).toContain('0');
    // The pieces are placed one at a time with the help button, which is how a keyboard plays.
    const help = screen.getByRole('button', { name: 'Place one for me' });
    for (let placed = 1; placed <= 3; placed++) {
      fireEvent.click(help);
      expect(screen.getByText('of 4 in place').parentElement?.textContent).toContain(String(placed));
    }
    fireEvent.click(help);
    const done = await screen.findByRole('status');
    expect(done.textContent).toContain('Done!');
    expect(done.textContent).toContain('4 pieces');
    expect((help as HTMLButtonElement).disabled).toBe(true);
    // And another can be made.
    fireEvent.click(screen.getByRole('button', { name: 'Make another' }));
    expect(screen.getByRole('button', { name: 'Make the puzzle' })).toBeTruthy();
  });

  it('says how to play, and with turned pieces, how to turn them, and turns a piece back for the help button', async () => {
    render(<JigsawWorkspace maker={maker}>heading</JigsawWorkspace>);
    const option = await screen.findByRole('checkbox', { name: /Turned pieces/ });
    await waitFor(() => expect((option as HTMLInputElement).disabled).toBe(false));
    fireEvent.click(option);
    await waitFor(() => expect(window.location.hash).toContain('turn=1'));
    fireEvent.click(screen.getByRole('button', { name: 'Make the puzzle' }));
    await screen.findByRole('region', { name: 'Your puzzle' });
    expect(screen.getByRole('heading', { name: 'How to play' })).toBeTruthy();
    expect(screen.getByText(/Pick up a piece:/)).toBeTruthy();
    expect(screen.getByText(/Turn it:/)).toBeTruthy();
    // Nothing is chosen yet, so there is nothing to turn.
    expect((screen.getByRole('button', { name: 'Turn the chosen piece right' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    // Placing a piece for you turns it the right way up first.
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Place one for me' }));
    expect((await screen.findByRole('status')).textContent).toContain('Done!');
  });

  it('shows the picture on request, and goes back to choosing', async () => {
    await start();
    const peek = screen.getByRole('button', { name: 'Peek at the picture' });
    fireEvent.click(peek);
    expect(screen.getByRole('button', { name: 'Hide the picture' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'New puzzle' }));
    expect(screen.getByRole('button', { name: 'Make the puzzle' })).toBeTruthy();
  });

  it('says so when the picture cannot be made', async () => {
    const broken: PuzzleMaker = async () => {
      throw new Error('The picture could not be made.');
    };
    render(<JigsawWorkspace maker={broken}>heading</JigsawWorkspace>);
    const make = await screen.findByRole('button', { name: 'Make the puzzle' });
    await waitFor(() => expect((make as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(make);
    expect((await screen.findByRole('alert')).textContent).toContain('could not be made');
    expect(screen.queryByRole('region', { name: 'Your puzzle' })).toBeNull();
  });
});
