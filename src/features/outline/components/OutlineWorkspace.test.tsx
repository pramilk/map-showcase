import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { askedAt, newRound, placesOf, type RawShape, seeded } from '../domain/outlineGame';
import { OutlineWorkspace } from './OutlineWorkspace';

const SEED = 4;

/** Twelve squares of different sizes, named as if they were countries. */
const shapes: RawShape[] = Array.from({ length: 12 }, (_, i) => ({
  id: `c${i}`,
  name: `Landia ${String.fromCharCode(65 + i)}`,
  polygons: [[[i * 10, 0, i * 10, 12 - i / 2, i * 10 + 8, 12 - i / 2, i * 10 + 8, 0, i * 10, 0]]],
}));
const load = async () => shapes;

/** What the questions of the round will be, made the way the game makes them. */
const expected = () => {
  const places = placesOf('countries', shapes);
  return newRound(askedAt(places, 'countries', 'easy'), places, seeded(SEED));
};

const start = async () => {
  render(
    <OutlineWorkspace load={load} seed={SEED}>
      heading
    </OutlineWorkspace>,
  );
  const button = await screen.findByRole('button', { name: /Start a round/ });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(button);
};

describe('OutlineWorkspace', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('plays a round of choosing, says where each place is, and ends with the score and the misses', async () => {
    await start();
    const questions = expected();
    for (const [i, { place, choices }] of questions.entries()) {
      expect(screen.getByRole('img', { name: 'The outline of a country to be guessed' })).toBeTruthy();
      expect(screen.getByText(`of ${questions.length}`)).toBeTruthy();
      // The first three are answered right, the fourth wrongly, and the rest skipped.
      if (i < 3) fireEvent.click(screen.getByRole('button', { name: place.name }));
      else if (i === 3)
        fireEvent.click(screen.getByRole('button', { name: choices.find((name) => name !== place.name) as string }));
      else fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
      expect(screen.getByRole('status').textContent).toContain(`It is ${place.name}.`);
      expect(screen.getByRole('img', { name: `Where ${place.name} is` })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: i === questions.length - 1 ? 'See how you did' : 'Next' }));
    }
    const result = screen.getByRole('region', { name: 'Your result' });
    expect(result.textContent).toContain('3');
    expect(result.textContent).toContain('of 10');
    // The seven that were missed are listed, with what was said of the one that was answered.
    expect(result.querySelectorAll('li')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy();
    expect(window.localStorage.getItem('outline-best:countries-easy')).toBe('3');
  });

  it('can be played by typing, and takes another spelling as right', async () => {
    render(
      <OutlineWorkspace load={load} seed={SEED}>
        heading
      </OutlineWorkspace>,
    );
    fireEvent.click(await screen.findByRole('radio', { name: /Type/ }));
    const button = await screen.findByRole('button', { name: /Start a round/ });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(button);
    const [first] = expected();
    const box = screen.getByLabelText('Name of the country');
    // Capitals, spaces and punctuation do not matter.
    fireEvent.change(box, { target: { value: `  ${first?.place.name.toUpperCase()}  ` } });
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    expect(screen.getByRole('status').textContent).toContain('Right!');
  });

  it('keeps no state in the address, and can be stopped half way', async () => {
    await start();
    expect(window.location.hash).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Stop the round' }));
    expect(screen.getByRole('button', { name: /Start a round/ })).toBeTruthy();
  });
});
