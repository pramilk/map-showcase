import { describe, expect, it } from 'vitest';
import { tagId, tagOf } from './nameTag';

describe('name tags', () => {
  it('names an image by its words and colour, and reads them back, whatever the words', () => {
    const id = tagId('Côte d’Ivoire & co', '#e69f00');
    expect(id.startsWith('tag-e69f00-')).toBe(true);
    expect(tagOf(id)).toEqual({ name: 'Côte d’Ivoire & co', color: '#e69f00' });
  });

  it('cuts long names, and ignores any other image', () => {
    expect(tagOf(tagId('x'.repeat(50), '#000000'))?.name).toHaveLength(32);
    expect(tagOf('badge-3')).toBeNull();
    expect(tagOf('tag-zzzzzz-India')).toBeNull();
    expect(tagOf('tag-000000-%E0%A4')).toBeNull();
  });
});
