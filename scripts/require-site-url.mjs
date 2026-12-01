// Stops a deploy that would publish canonical URLs and a sitemap for the placeholder domain.
const url = process.env.SITE_URL;

if (!url?.startsWith('https://')) {
  console.error('Set SITE_URL to the public https:// origin before deploying.');
  process.exit(1);
}
