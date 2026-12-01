import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { rssFeed } from '../shared/site/rssFeed';

export const GET: APIRoute = async ({ site }) => {
  const articles = (await getCollection('blog')).sort(
    (a, b) => b.data.published.valueOf() - a.data.published.valueOf(),
  );
  const feed = rssFeed(
    { title: 'MapShowcase blog', description: 'How web maps and routing work.', url: new URL('/blog/', site).href },
    articles.map(({ id, data }) => ({ ...data, url: new URL(`/blog/${id}/`, site).href })),
  );
  return new Response(feed, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
};
