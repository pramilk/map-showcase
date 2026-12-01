// A plain index of the site for language models (llmstxt.org).
import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { DEMOS } from '../shared/site/demos';

export const GET: APIRoute = async ({ site }) => {
  const link = (path: string) => new URL(path, site).href;
  const tools = DEMOS.filter((demo) => demo.status === 'live').map(
    (demo) => `- [${demo.title}](${link(`/${demo.slug}/`)}): ${demo.summary}`,
  );
  const articles = (await getCollection('blog')).map(
    ({ id, data }) => `- [${data.title}](${link(`/blog/${id}/`)}): ${data.description}`,
  );
  const body = [
    '# MapShowcase',
    '',
    '> Map tools, routing demos and open map data, built with MapLibre GL JS.',
    '',
    '## Tools',
    ...tools,
    '',
    '## Articles',
    ...articles,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
