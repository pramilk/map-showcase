import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { BLOG_GROUP_IDS } from './content/blogGroups';

/** Add a blog article by adding a Markdown file to src/content/blog/. */
const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '*.md' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    published: z.coerce.date(),
    group: z.enum(BLOG_GROUP_IDS),
    /** Where the article stands among those of its topic, when title order is not the one to read them in. */
    order: z.number().optional(),
  }),
});

export const collections = { blog };
