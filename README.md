# Slope & Signal

Site for slopeandsignal.com. Built with Astro and deployed to GitHub Pages on every push to `main`.

## Posting

1. Copy `src/content/blog/post-template.md` to a new file. The file name becomes the URL, so `fix-your-checkout.md` lives at `/blog/fix-your-checkout/`.
2. Fill in `title`, `description` and `pubDate`, and set `draft: false`.
3. Write the post in Markdown and push to `main`. It's live in a minute or two, and the sitemap and RSS feed update on their own.

You can do all of this in the GitHub web editor, with no local setup.

## Layout

- `public/index.html` is the home page, copied as is.
- `src/layouts/Base.astro` is the shell for blog pages.
- `src/pages/sitemap.xml.js` and `src/pages/blog/rss.xml.js` generate the sitemap and feed.

## Local

```
npm install
npm run dev
```
