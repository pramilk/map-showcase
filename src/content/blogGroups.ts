/** The topics the blog is arranged by, in the order shown. Every article names one in its `group`. */
export const BLOG_GROUPS = {
  tools: { title: 'How the tools work', intro: 'What each tool on this site does, from input to result.' },
  routing: { title: 'Routing', intro: 'How the shortest and fastest ways are found on real roads.' },
  formats: { title: 'Map file formats', intro: 'The formats places, lines and areas are written in, one at a time.' },
  projections: {
    title: 'Map projections',
    intro:
      'How a sphere is flattened onto a map: what each projection keeps, what it gives up, and the formula behind it.',
  },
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

/** The articles under their topics, in the order they ask for or else by title. Topics without an article are left out. */
export function groupArticles<T extends { data: { group: BlogGroupId; title: string; order?: number | undefined } }>(
  articles: readonly T[],
): BlogGroup<T>[] {
  return BLOG_GROUP_IDS.flatMap((id) => {
    const inGroup = articles
      .filter((article) => article.data.group === id)
      // By the order the articles ask for, if they do, and then by title.
      .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0) || a.data.title.localeCompare(b.data.title));
    return inGroup.length > 0 ? [{ id, ...BLOG_GROUPS[id], articles: inGroup }] : [];
  });
}
