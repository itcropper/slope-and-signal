import { getCollection } from 'astro:content';
export async function GET({ site }) {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const urls = [{ loc: new URL('/', site).href }];
  if (posts.length) urls.push({ loc: new URL('/blog/', site).href });
  for (const p of posts) urls.push({ loc: new URL(`/blog/${p.id}/`, site).href, lastmod: (p.data.updatedDate ?? p.data.pubDate).toISOString().slice(0, 10) });
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
