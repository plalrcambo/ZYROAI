import { isSafePublicHttpsUrl } from './textQuality.ts';

export const PUBLIC_APIS_REPO_URL = 'https://github.com/public-apis/public-apis';
export const PUBLIC_APIS_RAW_README_URL =
  'https://raw.githubusercontent.com/public-apis/public-apis/master/README.md';

export const SECURITY_SECTIONS = [
  'Security',
  'Anti-Malware',
  'Authentication & Authorization',
  'Data Validation',
] as const;

export type SecurityApiCategory = (typeof SECURITY_SECTIONS)[number];

export interface PublicApiSecurityEntry {
  name: string;
  url: string;
  description: string;
  auth: string;
  https: boolean;
  category: SecurityApiCategory;
}

const ROW_LINK_REGEX = /^\[([^\]]+)\]\((https:\/\/[^)\s]+)\)$/;

/**
 * Parses defensive security-related Markdown tables from the public-apis README
 * (`Security`, `Anti-Malware`, `Authentication & Authorization`, `Data Validation`).
 * Only entries with safe public HTTPS URLs are kept.
 */
export function parsePublicApisSecurityMarkdown(readme: string): PublicApiSecurityEntry[] {
  if (!readme) return [];
  const entries: PublicApiSecurityEntry[] = [];
  const seenUrls = new Set<string>();

  for (const section of SECURITY_SECTIONS) {
    const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const headingRegex = new RegExp(`^###\\s+${escaped}\\s*\\r?\\n`, 'm');
    const headingMatch = headingRegex.exec(readme);
    if (!headingMatch) continue;
    const rest = readme.slice(headingMatch.index + headingMatch[0].length);
    const nextBoundary = rest.search(/^(?:###\s|<br\s*\/?>|\*\*\[Back to Index\]\*\*)/m);
    const body = nextBoundary === -1 ? rest : rest.slice(0, nextBoundary);

    const lines = body.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('|')) continue;
      const cells = line
        .split('|')
        .map((c) => c.trim())
        .filter((c, i, arr) => !(i === 0 && c === '') && !(i === arr.length - 1 && c === ''));
      if (cells.length < 4) continue;
      if (/^API$|^:?-+:?$/i.test(cells[0])) continue;

      const linkMatch = cells[0].match(ROW_LINK_REGEX);
      if (!linkMatch) continue;
      const name = linkMatch[1].trim();
      const url = linkMatch[2].trim();
      const description = cells[1].replace(/\s+/g, ' ').trim();
      const auth = cells[2].replace(/`/g, '').trim() || 'No';
      const https = /^yes$/i.test(cells[3]);

      if (!https || !isSafePublicHttpsUrl(url)) continue;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);

      entries.push({
        name,
        url,
        description,
        auth,
        https,
        category: section,
      });
    }
  }

  return entries;
}

const KEYWORD_SYNONYMS: Array<{ match: RegExp; boost: string[] }> = [
  { match: /(malware|virus|phish|url|link|scan|malware|មេរោគ|លីង)/i, boost: ['malware', 'virus', 'phish', 'url', 'threat', 'safe', 'scan'] },
  { match: /(password|auth|login|jwt|oauth|session|2fa|otp|ពាក្យសម្ងាត់|គណនី)/i, boost: ['password', 'auth', 'oauth', 'token', 'login', 'identity', 'breach', 'pwned'] },
  { match: /(bot|ddos|rate|spam|captcha|firewall|flood|បូត|ការពារ)/i, boost: ['bot', 'captcha', 'abuse', 'firewall', 'rate', 'threat', 'spam'] },
  { match: /(input|email|valid|sql|xss|sanitize|form|ទិន្នន័យ|វាយបញ្ចូល)/i, boost: ['email', 'valid', 'verify', 'sanitize', 'domain', 'disposable', 'ip'] },
  { match: /(ssl|tls|cert|header|https|dns|domain|វិញ្ញាបនបត្រ)/i, boost: ['ssl', 'tls', 'cert', 'dns', 'domain', 'https', 'whois'] },
];

/**
 * Ranks and selects the most relevant defensive public-apis entries for a user prompt/code review.
 */
export function selectRelevantSecurityApis(
  entries: PublicApiSecurityEntry[],
  queryText: string,
  limit: number = 8
): PublicApiSecurityEntry[] {
  if (entries.length === 0) return [];
  const lowerQuery = (queryText ?? '').toLowerCase();
  const queryWords = lowerQuery
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const boostedKeywords = new Set<string>(queryWords);
  for (const syn of KEYWORD_SYNONYMS) {
    if (syn.match.test(lowerQuery)) {
      for (const word of syn.boost) boostedKeywords.add(word);
    }
  }

  const scored = entries.map((entry) => {
    const hay = `${entry.name} ${entry.description} ${entry.category}`.toLowerCase();
    let score = 0;
    if (entry.auth.toLowerCase() === 'no') score += 2; // Free, no-key options are easiest to adopt
    if (entry.category === 'Security') score += 2;
    if (entry.category === 'Anti-Malware') score += 1.5;
    if (entry.category === 'Authentication & Authorization') score += 1.2;
    for (const kw of boostedKeywords) {
      if (hay.includes(kw)) score += 3;
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));

  // Ensure diverse categories in the top picks
  const picked: PublicApiSecurityEntry[] = [];
  const categoryCount = new Map<string, number>();
  for (const item of scored) {
    const c = categoryCount.get(item.entry.category) ?? 0;
    if (c >= 3 && scored.length > limit) continue;
    picked.push(item.entry);
    categoryCount.set(item.entry.category, c + 1);
    if (picked.length >= limit) break;
  }
  return picked;
}

/**
 * Formats selected live entries from github.com/public-apis/public-apis for LLM context grounding.
 */
export function formatSecurityApisContext(entries: PublicApiSecurityEntry[]): string {
  if (entries.length === 0) return '';
  return [
    `Live Defensive API References fetched from ${PUBLIC_APIS_REPO_URL}:`,
    ...entries.map(
      (e, idx) =>
        `[PublicAPI ${idx + 1}] (${e.category}) ${e.name} — ${e.description} | Auth: ${e.auth} | URL: ${e.url}`
    ),
  ].join('\n');
}
