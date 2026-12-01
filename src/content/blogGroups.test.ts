import { describe, expect, it } from 'vitest';
import { groupArticles } from './blogGroups';

const article = (group: 'tools' | 'routing' | 'maps' | 'projections', title: string, order?: number) => ({
  data: { group, title, order },
});

describe('groupArticles', () => {
  it('lists articles under their topics, in order, and skips empty topics', () => {
    const groups = groupArticles([article('maps', 'Tiles'), article('tools', 'Zed'), article('tools', 'Abc')]);
    expect(groups.map((group) => group.title)).toEqual(['How the tools work', 'Maps and data']);
    expect(groups[0]?.articles.map((entry) => entry.data.title)).toEqual(['Abc', 'Zed']);
  });

  it('puts articles in the order they ask for, before those that ask for none, then by title', () => {
    const [group] = groupArticles([
      article('projections', 'Zed', 2),
      article('projections', 'Abc'),
      article('projections', 'Overview', 1),
    ]);
    expect(group?.articles.map((entry) => entry.data.title)).toEqual(['Abc', 'Overview', 'Zed']);
  });
});
