import { describe, expect, it } from 'vitest';
import { momentLabel } from './momentLabel';

describe('momentLabel', () => {
  const ms = Date.parse('2026-08-12T18:54:00Z');

  it('gives the local time first, with the zone, and UTC in brackets', () => {
    expect(momentLabel(ms, 'America/Los_Angeles')).toBe('11:54 AM PDT (18:54 UTC)');
    expect(momentLabel(ms, 'Europe/Madrid')).toMatch(/^8:54 PM GMT\+2 \(18:54 UTC\)$/);
    expect(momentLabel(ms, 'UTC')).toBe('6:54 PM UTC (18:54 UTC)');
  });

  it('uses the browser own zone when none is given, and just UTC for a zone it does not know', () => {
    expect(momentLabel(ms)).toMatch(/\(18:54 UTC\)$/);
    expect(momentLabel(ms, 'Nowhere/Land')).toBe('18:54 UTC');
  });
});
