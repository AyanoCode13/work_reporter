import type { RequestHandler } from "@builder.io/qwik-city";

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://work-reporter.onrender.com/</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
  <url>
    <loc>https://work-reporter.onrender.com/home</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
  <url>
    <loc>https://work-reporter.onrender.com/privacy</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
  <url>
    <loc>https://work-reporter.onrender.com/terms</loc>
    <lastmod>2026-12-26</lastmod>
  </url>
</urlset>
`;

export const onGet: RequestHandler = async (event) => {
  event.headers.set("Content-Type", "application/xml; charset=utf-8");
  event.headers.set("Cache-Control", "no-store");
  throw event.send(200, sitemap);
};
