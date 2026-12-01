import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ChoroplethWorkspace } from './ChoroplethWorkspace';

describe('ChoroplethWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/choropleth-map-maker/'));
  afterEach(cleanup);

  it('draws a map from pasted values and reports unmatched rows', async () => {
    render(<ChoroplethWorkspace>heading</ChoroplethWorkspace>);
    fireEvent.change(screen.getByLabelText('Countries and values'), {
      target: { value: 'country,people\nFrance,68\nJapan,124\nAtlantis,1' },
    });
    expect(screen.getByRole('status').textContent).toBe('2 countries matched, 1 rows with a problem');
    expect(screen.getByText('Row 3: no country called “Atlantis”.')).toBeTruthy();
    expect(await screen.findByRole('img', { name: 'World map coloured by value' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Colours' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'continuous' } });
    expect(screen.queryByRole('list', { name: 'Colours' })).toBeNull();
    await waitFor(() => expect(window.location.hash).toContain('by=continuous'));
  });
});
