// @vitest-environment node
// Every picture, article and source file an article points to must exist.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FOLDER = 'src/content/blog';
const SOURCE = /https:\/\/github\.com\/pramilk\/map-showcase\/blob\/main\/([^\s)"]+)/g;
const MEDIA = /\/blog-media\/[^\s)"]+/g;
const ARTICLE = /\]\(\/blog\/([a-z0-9-]+)\/\)/g;

describe('blog links', () => {
  it('point to files that exist', () => {
    for (const file of readdirSync(FOLDER)) {
      const text = readFileSync(`${FOLDER}/${file}`, 'utf8');
      for (const [, path] of text.matchAll(SOURCE)) expect(existsSync(path ?? ''), `${file}: ${path}`).toBe(true);
      for (const [path] of text.matchAll(MEDIA)) expect(existsSync(`public${path}`), `${file}: ${path}`).toBe(true);
      for (const [, slug] of text.matchAll(ARTICLE)) {
        expect(existsSync(`${FOLDER}/${slug}.md`), `${file}: ${slug}`).toBe(true);
      }
    }
  });
});
