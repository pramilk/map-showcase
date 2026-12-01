/** The topics the blog is arranged by, in the order shown. Every article names one in its `group`. */
export const BLOG_GROUPS = {
  tools: { title: 'How the tools work', intro: 'What each tool on this site does, from input to result.' },
  routing: { title: 'Routing', intro: 'How the shortest and fastest ways are found on real roads.' },
  formats: { title: 'Map file formats', intro: 'The formats places, lines and areas are written in, one at a time.' },
  maps: { title: 'Maps and data', intro: 'How the world is flattened, cut up and delivered to your screen.' },
} as const;

export type BlogGroupId = keyof typeof BLOG_GROUPS;

export const BLOG_GROUP_IDS = Object.keys(BLOG_GROUPS) as [BlogGroupId, ...BlogGroupId[]];

export interface BlogGroup<T> {
  id: BlogGroupId;
  title: string;
  intro: string;
  articles: T[];
}

/** The articles under their topics, in title order. Topics without an article are left out. */
export function groupArticles<T extends { data: { group: BlogGroupId; title: string } }>(
  articles: readonly T[],
): BlogGroup<T>[] {
  return BLOG_GROUP_IDS.flatMap((id) => {
    const inGroup = articles
      .filter((article) => article.data.group === id)
      .sort((a, b) => a.data.title.localeCompare(b.data.title));
    return inGroup.length > 0 ? [{ id, ...BLOG_GROUPS[id], articles: inGroup }] : [];
  });
}
