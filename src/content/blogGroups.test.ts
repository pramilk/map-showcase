import { describe, expect, it } from 'vitest';
import { groupArticles } from './blogGroups';

const article = (group: 'tools' | 'routing' | 'maps', title: string) => ({ data: { group, title } });

describe('groupArticles', () => {
  it('lists articles under their topics, in order, and skips empty topics', () => {
    const groups = groupArticles([article('maps', 'Tiles'), article('tools', 'Zed'), article('tools', 'Abc')]);
    expect(groups.map((group) => group.title)).toEqual(['How the tools work', 'Maps and data']);
    expect(groups[0]?.articles.map((entry) => entry.data.title)).toEqual(['Abc', 'Zed']);
  });
});
