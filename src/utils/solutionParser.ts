import type { GroundedSource, ParsedSolution } from '../types';

export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
];

const SECTION_PATTERNS: Array<{
  key: keyof Pick<ParsedSolution, 'finalAnswer' | 'stepsMarkdown' | 'verification' | 'keyTakeaways' | 'commonPitfalls'>;
  regex: RegExp;
}> = [
  {
    key: 'finalAnswer',
    regex: /^(?:ចម្លើយសង្ខេប|ចម្លើយចុងក្រោយ|ចម្លើយត្រឹមត្រូវ|Final Answer|Summary Answer)/i,
  },
  {
    key: 'stepsMarkdown',
    regex: /^(?:ដំណោះស្រាយតាមជំហាន|ដំណោះស្រាយលម្អិត|វិធីដោះស្រាយ|ការពន្យល់លម្អិត|Step-by-Step|Solution)/i,
  },
  {
    key: 'verification',
    regex: /^(?:ការផ្ទៀងផ្ទាត់ចម្លើយ|ការផ្ទៀងផ្ទាត់|ផ្ទៀងផ្ទាត់|Verification|Double[- ]?Check)/i,
  },
  {
    key: 'keyTakeaways',
    regex: /^(?:គំនិតគន្លឹះ|រូបមន្តសំខាន់ៗ|ចំណុចសំខាន់|Key Takeaways|Key Concepts)/i,
  },
  {
    key: 'commonPitfalls',
    regex: /^(?:កំហុសដែលគួរជៀសវាង|កំហុសទូទៅ|ចំណាំសំខាន់|Common Pitfalls|Common Mistakes)/i,
  },
];

/**
 * Splits structured Markdown produced by the lesson solver into distinct textbook sections.
 * Gracefully falls back to rawMarkdown if headings are still streaming or formatted differently.
 */
export function parseSolutionMarkdown(rawMarkdown: string): ParsedSolution {
  const normalized = (rawMarkdown ?? '').replace(/\r\n/g, '\n').trim();
  const empty: ParsedSolution = {
    finalAnswer: '',
    stepsMarkdown: '',
    verification: '',
    keyTakeaways: '',
    commonPitfalls: '',
    rawMarkdown: normalized,
    hasStructuredSections: false,
  };

  if (!normalized) {
    return empty;
  }

  const lines = normalized.split('\n');
  let activeKey: keyof Pick<
    ParsedSolution,
    'finalAnswer' | 'stepsMarkdown' | 'verification' | 'keyTakeaways' | 'commonPitfalls'
  > | null = null;
  let inCodeFence = false;
  let matchedCount = 0;

  const buckets: Record<
    'finalAnswer' | 'stepsMarkdown' | 'verification' | 'keyTakeaways' | 'commonPitfalls',
    string[]
  > = {
    finalAnswer: [],
    stepsMarkdown: [],
    verification: [],
    keyTakeaways: [],
    commonPitfalls: [],
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
    }

    if (!inCodeFence) {
      const headingMatch = line.match(/^#{2,3}\s+(?:\d+[\.\)]\s*)?(.+?)\s*$/);
      if (headingMatch) {
        const headingTitle = headingMatch[1].replace(/\*\*/g, '').replace(/[:：]+$/, '').trim();
        const found = SECTION_PATTERNS.find((entry) => entry.regex.test(headingTitle));
        if (found) {
          activeKey = found.key;
          matchedCount += 1;
          continue;
        }
      }
    }

    if (activeKey) {
      buckets[activeKey].push(line);
    }
  }

  if (matchedCount === 0) {
    return empty;
  }

  return {
    finalAnswer: buckets.finalAnswer.join('\n').trim(),
    stepsMarkdown: buckets.stepsMarkdown.join('\n').trim(),
    verification: buckets.verification.join('\n').trim(),
    keyTakeaways: buckets.keyTakeaways.join('\n').trim(),
    commonPitfalls: buckets.commonPitfalls.join('\n').trim(),
    rawMarkdown: normalized,
    hasStructuredSections: matchedCount >= 2 || buckets.finalAnswer.length > 0,
  };
}

/**
 * Validates and normalizes an external URL so only safe http(s) links are accepted.
 */
export function sanitizeSafeUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomain(rawUrl: string): string {
  const safe = sanitizeSafeUrl(rawUrl);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/**
 * Deduplicates grounded web citation URLs and drops unsafe or malformed entries.
 */
export function deduplicateSources(
  candidates: Array<{ url?: string; title?: string }>
): GroundedSource[] {
  const seen = new Set<string>();
  const result: GroundedSource[] = [];

  for (const candidate of candidates) {
    if (!candidate.url) continue;
    const safeUrl = sanitizeSafeUrl(candidate.url);
    if (!safeUrl || seen.has(safeUrl)) continue;
    seen.add(safeUrl);
    const domain = extractDomain(safeUrl);
    const title = (candidate.title ?? '').trim() || domain || safeUrl;
    result.push({ url: safeUrl, title, domain });
  }

  return result;
}

/**
 * Parses whitespace/newline-separated reference URLs supplied by the user.
 */
export function parseReferenceUrls(rawText: string): { valid: string[]; invalid: string[] } {
  const tokens = (rawText ?? '')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    const safe = sanitizeSafeUrl(token);
    if (safe) {
      if (!seen.has(safe)) {
        seen.add(safe);
        valid.push(safe);
      }
    } else {
      invalid.push(token);
    }
  }

  return { valid: valid.slice(0, 5), invalid };
}

export function validateAttachment(file: {
  name: string;
  type: string;
  size: number;
}): { ok: boolean; error?: string } {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type)) {
    return {
      ok: false,
      error: 'Please upload an image (PNG, JPG, WebP) or PDF file only.',
    };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: 'File is too large. Please choose a file under 8 MB.',
    };
  }
  return { ok: true };
}

export function buildLessonTitle(question: string, attachmentName?: string): string {
  const clean = question.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return attachmentName ? `Lesson from ${attachmentName}` : 'New Lesson Question';
  }
  return clean.length > 72 ? `${clean.slice(0, 72)}…` : clean;
}

export function validateLessonInput(
  question: string,
  hasAttachment: boolean
): { ok: boolean; error?: string } {
  const clean = (question ?? '').trim();
  if (!clean && !hasAttachment) {
    return {
      ok: false,
      error: 'Please type a question or attach an image/PDF first.',
    };
  }
  if (clean && clean.length < 3 && !hasAttachment) {
    return {
      ok: false,
      error: 'Please enter a question of at least 3 characters.',
    };
  }
  return { ok: true };
}
