export interface FeedItem {
  title: string;
  description: string;
  url: string;
  published: Date;
}

const escapeXml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** An RSS 2.0 feed. */
export function rssFeed(channel: { title: string; description: string; url: string }, items: readonly FeedItem[]) {
  const entries = items.map(
    (item) =>
      `<item><title>${escapeXml(item.title)}</title><link>${escapeXml(item.url)}</link><guid>${escapeXml(item.url)}</guid><description>${escapeXml(item.description)}</description><pubDate>${item.published.toUTCString()}</pubDate></item>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeXml(channel.title)}</title><link>${escapeXml(channel.url)}</link><description>${escapeXml(channel.description)}</description>${entries.join('')}</channel></rss>`;
}
