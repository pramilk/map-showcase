import { describe, expect, it } from 'vitest';
import { popupElement } from './popupElement';

describe('popupElement', () => {
  it('writes the heading, a lead, pills, a list and a note as text, never as HTML', () => {
    const element = popupElement({
      title: '<b>Stop</b>',
      lead: { value: '12 min', caption: 'by transit' },
      chips: [{ label: '40', color: '#123456', ink: '#ffffff' }],
      list: [
        {
          chip: { label: '2 Line', color: '#0b6fa4', ink: '#ffffff' },
          text: 'to Redmond',
          detail: '8:09 am · 8:28 am',
        },
      ],
      rows: [['Range', '10–14 min']],
      note: 'Click for the timetable.',
    });
    expect(element.querySelector('.path-popup-title')?.textContent).toBe('<b>Stop</b>');
    expect(element.querySelector('b')).toBeNull();
    expect(element.querySelector('.path-popup-lead')?.textContent).toBe('12 minby transit');
    expect(element.querySelector('.path-popup-chips .path-popup-chip')?.textContent).toBe('40');
    const item = element.querySelector('.path-popup-list li');
    expect(item?.textContent).toBe('2 Lineto Redmond8:09 am · 8:28 am');
    expect(element.querySelector('dd')?.textContent).toBe('10–14 min');
    expect(element.querySelector('.path-popup-note')?.textContent).toBe('Click for the timetable.');
  });

  it('leaves out what it is not given', () => {
    const element = popupElement({ title: 'Here', rows: [] });
    expect(element.children).toHaveLength(1);
  });
});
