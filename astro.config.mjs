import { defineConfig } from 'astro/config';

// The home page is public/index.html, copied as is.
// Blog posts are Markdown files in src/content/blog.
export default defineConfig({
  site: 'https://slopeandsignal.com',
  trailingSlash: 'ignore',
});
