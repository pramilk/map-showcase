import { describe, expect, it } from 'vitest';
import { popupElement } from './popupElement';

describe('popupElement', () => {
  it('pairs each label with its value and never reads text as HTML', () => {
    const element = popupElement({ title: '<b>t</b>', rows: [['Distance', '1 mi']] });
    expect(element.querySelector('b')).toBeNull();
    expect(element.querySelector('.path-popup-title')?.textContent).toBe('<b>t</b>');
    expect(element.querySelector('dt')?.textContent).toBe('Distance');
    expect(element.querySelector('dd')?.textContent).toBe('1 mi');
  });
});
