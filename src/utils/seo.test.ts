import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectAbsoluteSeoUrls,
  normalizePublicOrigin,
  resolveSiteOrigin,
} from './seo.ts';

test('normalizePublicOrigin validates safe http/https origins and rejects invalid input', () => {
  assert.equal(normalizePublicOrigin('https://zyroai.com/some/path?x=1'), 'https://zyroai.com');
  assert.equal(normalizePublicOrigin('zyroai.com'), 'https://zyroai.com');
  assert.equal(normalizePublicOrigin('javascript:alert(1)'), null);
  assert.equal(normalizePublicOrigin('https://bad host/'), null);
  assert.equal(normalizePublicOrigin(''), null);
});

test('resolveSiteOrigin prefers PUBLIC_SITE_URL, then APP_URL, then validated Host', () => {
  assert.equal(
    resolveSiteOrigin({
      publicSiteUrl: 'https://myzyro.com',
      appUrl: 'https://run.app',
      host: 'localhost:3000',
    }),
    'https://myzyro.com'
  );
  assert.equal(
    resolveSiteOrigin({
      publicSiteUrl: '',
      appUrl: 'https://ais-pre.run.app/foo',
      host: 'localhost:3000',
    }),
    'https://ais-pre.run.app'
  );
  assert.equal(
    resolveSiteOrigin({
      publicSiteUrl: '',
      appUrl: '',
      forwardedProto: 'https',
      host: 'zyroai.app',
    }),
    'https://zyroai.app'
  );
  assert.equal(
    resolveSiteOrigin({
      host: 'evil.com"><script>alert(1)</script>',
    }),
    null
  );
});

test('buildRobotsTxt and buildSitemapXml output valid crawler directives', () => {
  const robots = buildRobotsTxt('https://zyroai.com');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Disallow: \/api\//);
  assert.match(robots, /Sitemap: https:\/\/zyroai\.com\/sitemap\.xml/);

  const xml = buildSitemapXml('https://zyroai.com', '2026-12-30T10:00:00Z');
  assert.match(xml, /<loc>https:\/\/zyroai\.com\/<\/loc>/);
  assert.match(xml, /<lastmod>2026-12-30<\/lastmod>/);
});

test('injectAbsoluteSeoUrls upgrades relative OG/Twitter/JSON-LD assets and adds canonical', () => {
  const html = `<!doctype html><html><head>
    <meta property="og:image" content="/assets/zyroai_og.jpg" />
    <meta name="twitter:image" content="/assets/zyroai_og.jpg" />
    <script type="application/ld+json">{"image": "/assets/zyroai_og.jpg", "logo": "/assets/zyroai_icon.png"}</script>
  </head><body></body></html>`;
  const out = injectAbsoluteSeoUrls(html, 'https://zyroai.com');
  assert.match(out, /content="https:\/\/zyroai\.com\/assets\/zyroai_og\.jpg"/);
  assert.match(out, /"logo": "https:\/\/zyroai\.com\/assets\/zyroai_icon\.png"/);
  assert.match(out, /<link rel="canonical" href="https:\/\/zyroai\.com\/" \/>/);
  assert.match(out, /<meta property="og:url" content="https:\/\/zyroai\.com\/" \/>/);
});
