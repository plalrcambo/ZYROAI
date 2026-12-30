export const SITE_NAME = 'ZYROAI';
export const SITE_TITLE = 'ZYROAI – Smart Multilingual AI Assistant';
export const SITE_DESCRIPTION =
  'Chat, write, code, build quizzes, translate Khmer and English, analyze documents, and verify security with ZYROAI on web and mobile.';

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(value: string): string {
  return escapeHtmlAttr(value).replace(/'/g, '&apos;');
}

export function normalizePublicOrigin(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!SAFE_HOST_REGEX.test(parsed.host)) return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function resolveSiteOrigin(opts: {
  publicSiteUrl?: string | null;
  appUrl?: string | null;
  forwardedProto?: string | null;
  host?: string | null;
}): string | null {
  const fromPublic = normalizePublicOrigin(opts.publicSiteUrl);
  if (fromPublic) return fromPublic;

  const fromApp = normalizePublicOrigin(opts.appUrl);
  if (fromApp) return fromApp;

  const host = (opts.host ?? '').trim();
  if (!host || !SAFE_HOST_REGEX.test(host)) return null;

  const protoRaw = (opts.forwardedProto ?? '').split(',')[0]?.trim().toLowerCase();
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const proto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : isLocal ? 'http' : 'https';
  return `${proto}://${host}`;
}

export function buildRobotsTxt(origin: string | null): string {
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/'];
  if (origin) {
    lines.push('', `Sitemap: ${origin}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}

export function buildSitemapXml(origin: string, lastModIsoDate: string): string {
  const safeOrigin = escapeXml(origin);
  const safeDate = escapeXml(lastModIsoDate.slice(0, 10));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${safeOrigin}/</loc>`,
    `    <lastmod>${safeDate}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');
}

export function injectAbsoluteSeoUrls(html: string, origin: string | null): string {
  if (!origin) return html;
  const safeOrigin = escapeHtmlAttr(origin);
  const safeCanonical = `${safeOrigin}/`;
  const safeOgImage = `${safeOrigin}/assets/zyroai_og.jpg`;
  const safeIcon = `${safeOrigin}/assets/zyroai_icon.png`;

  let next = html;
  next = next.replace(
    /<meta property="og:image" content="[^"]*"\s*\/>/i,
    `<meta property="og:image" content="${safeOgImage}" />`
  );
  next = next.replace(
    /<meta name="twitter:image" content="[^"]*"\s*\/>/i,
    `<meta name="twitter:image" content="${safeOgImage}" />`
  );
  next = next.replace(
    /"image":\s*"\/assets\/zyroai_og\.jpg"/g,
    `"image": "${safeOgImage}"`
  );
  next = next.replace(
    /"logo":\s*"\/assets\/zyroai_icon\.png"/g,
    `"logo": "${safeIcon}"`
  );

  const dynamicTags = [
    `<link rel="canonical" href="${safeCanonical}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
  ].join('\n    ');

  if (!/rel="canonical"/i.test(next)) {
    next = next.replace('</head>', `    ${dynamicTags}\n  </head>`);
  }
  return next;
}
