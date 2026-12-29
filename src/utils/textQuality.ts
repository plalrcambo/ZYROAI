const PRAISE_REGEX =
  /(សរសើរ|ល្អណាស់|ល្អមែន|ពូកែ|ឆ្លាតណាស់|ឆ្លាតមែន|អស្ចារ្យ|អរគុណ|ពេញចិត្ត|ចូលចិត្តណាស់|great\s+job|good\s+job|well\s+done|awesome|amazing|thank\s+you|thanks|love\s+it|brilliant|perfect)/i;

const PRONUNCIATION_OR_ENGLISH_REGEX =
  /(សូរសព្ទ|សូរស័ព្ទ|របៀបអាន|អានជាខ្មែរ|អានម៉េច|បញ្ចេញសំឡេង|សរសេរជាខ្មែរ|បកប្រែ|ភាសាអង់គ្លេស|ពាក្យអង់គ្លេស|រៀនអង់គ្លេស|pronunc|phonetic|ipa|how\s+to\s+say|how\s+to\s+read|translate|transliterat|english\s+to\s+khmer|goodbye|hello|thank\s+you)/i;

const WEBSITE_RESEARCH_REGEX =
  /(វេបសាយ|គេហទំព័រ|លីង|តំណភ្ជាប់|តំបន់បណ្ដាញ|top\s*-?\s*up|ដាក់ពេជ្រ|បញ្ចូលទឹកប្រាក់|បញ្ចូលលុយ|ហាងអនឡាញ|កម្មវិធីល្អ|ធនាគារ|website|web\s*site|link|url|platform|recommend|compare\s+sites|where\s+to\s+buy|official\s+site)/i;

// Remove Extended_Pictographic emojis & skin-tone/VS16 modifiers while keeping Khmer,
// Latin, math operators, arrows, standard punctuation (! ? ។ ៖ « »), and markdown syntax.
const EMOJI_REGEX =
  /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+/gu;

/**
 * Checks whether the user's message is praising or thanking the assistant.
 * Per user preference, emojis are only permitted in reply to praise.
 */
export function isPraiseMessage(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (PRONUNCIATION_OR_ENGLISH_REGEX.test(clean)) return false;
  return PRAISE_REGEX.test(clean);
}

/**
 * Removes decorative emojis from assistant output unless the user explicitly praised the AI.
 * Preserves Khmer Unicode, English text, math symbols, and real punctuation (! ? ។ ៖).
 */
export function stripUnwantedEmojis(text: string, allowPraiseEmoji: boolean = false): string {
  if (!text) return '';
  if (allowPraiseEmoji) return text;
  return text
    .replace(EMOJI_REGEX, '')
    .replace(/^[ \t]+(?=[#*>-]|[^\s])/gm, (indent) => (indent.length > 4 ? indent : indent))
    .replace(/([#*]+)\s{2,}/g, '$1 ')
    .replace(/ {2,}/g, ' ')
    .replace(/^[ \t]*\n{3,}/gm, '\n\n');
}

/**
 * Detects requests involving English-to-Khmer pronunciation, phonetics, translation,
 * or Khmer orthography where deeper thinking produces accurate syllable-by-syllable sounds.
 */
export function isPronunciationOrEnglishLesson(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return PRONUNCIATION_OR_ENGLISH_REGEX.test(clean);
}

/**
 * Detects requests asking the AI to find, analyze, and link real websites/platforms
 * (e.g. game top-up websites in Cambodia, banking portals, learning platforms).
 */
export function shouldVerifyWebsites(text: string, useCanvas: boolean): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return WEBSITE_RESEARCH_REGEX.test(clean);
}

/**
 * Validates that a candidate URL is a safe, public HTTPS URL (prevents SSRF against local/private hosts).
 */
export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.')) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.includes(':') // block IPv6 literals
  ) {
    return false;
  }
  // Block raw IPv4 addresses (including private/loopback/link-local ranges)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return false;
  }
  return true;
}

export type CalloutTone = 'critical' | 'warning' | 'info' | 'tip' | 'safe' | null;

/**
 * Detects real Khmer/English punctuation & badge callout markers inside blockquotes
 * so the UI can render vibrant semantic color-coded cards.
 */
export function detectCalloutTone(plainText: string): CalloutTone {
  const clean = (plainText ?? '').trim();
  if (!clean) return null;
  if (/^(\[!(?:critical|danger|error)\]|\[(?:critical|high|danger|vulnerable|គ្រោះថ្នាក់|ហានិភ័យខ្ពស់)\]|critical[៖:!]|danger[៖:!]|គ្រោះថ្នាក់[៖:!]|ហានិភ័យខ្ពស់[៖:!])/i.test(clean)) {
    return 'critical';
  }
  if (/^(\[!(?:warning|caution)\]|\[(?:warning|medium|caution|ប្រយ័ត្ន)\]|ព្រមាន!|ប្រុងប្រយ័ត្ន!|សំខាន់!|warning[៖:!]|important[៖:!]|caution[៖:!]|ប្រយ័ត្ន[៖:!])/i.test(clean)) {
    return 'warning';
  }
  if (/^(\[!(?:safe|fixed|hardened)\]|\[(?:safe|fixed|hardened|ការពារ|ដំណោះស្រាយ)\]|ដំណោះស្រាយការពារ[៖:!]|ការពារ[៖:!]|hardened[៖:!]|fixed[៖:!])/i.test(clean)) {
    return 'safe';
  }
  if (/^(\[!(?:info|note)\]|\[(?:info|note|ចំណាំ|សំខាន់)\]|ចំណាំ[៖:]|ចំណុចសំខាន់[៖:]|note[៖:])/i.test(clean)) {
    return 'info';
  }
  if (/^(\[!tip\]|\[(?:tip|key|គន្លឹះ)\]|គន្លឹះ[៖:]|ជំហានបន្ទាប់[៖:]|tip[៖:])/i.test(clean)) {
    return 'tip';
  }
  return null;
}
