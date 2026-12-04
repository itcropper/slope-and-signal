import { getCollection } from 'astro:content';
// Every public page. Update lastmod when a page's content changes meaningfully, not on every build.
// Keep shared-result links (#r=) and ?src= variants out.
const STATIC = [
  { path: '/', lastmod: '2026-12-04' },
  { path: '/growth-check/', lastmod: '2026-12-04' },
  { path: '/sample/', lastmod: '2026-12-04' },
  { path: '/tools/ab-test-calculator/', lastmod: '2026-12-04' },
  { path: '/audits/funnel-report/', lastmod: '2026-12-04' },
  { path: '/audits/ecommerce-conversion/', lastmod: '2026-12-04' },
  { path: '/audits/experimentation-setup/', lastmod: '2026-12-04' },
  { path: '/audits/tracking/', lastmod: '2026-12-04' },
  { path: '/guides/what-is-a-growth-audit/', lastmod: '2026-12-04' },
  { path: '/guides/growth-audit-cost/', lastmod: '2026-12-04' },
  { path: '/guides/growth-audit-vs-cro-agency-vs-fractional/', lastmod: '2026-12-04' },
  { path: '/guides/enough-traffic-to-ab-test/', lastmod: '2026-12-04' },
  { path: '/guides/glossary/', lastmod: '2026-12-04' },
];
export async function GET({ site }) {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const urls = STATIC.map((p) => ({ loc: new URL(p.path, site).href, lastmod: p.lastmod }));
  if (posts.length) urls.push({ loc: new URL('/blog/', site).href });
  for (const p of posts) urls.push({ loc: new URL(`/blog/${p.id}/`, site).href, lastmod: (p.data.updatedDate ?? p.data.pubDate).toISOString().slice(0, 10) });
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
