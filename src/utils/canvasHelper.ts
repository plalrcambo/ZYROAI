/**
 * Removes any stray Thai Unicode characters (U+0E00–U+0E7F) so responses
 * strictly stay in Khmer (and English for technical terms/code when needed).
 */
export function stripThaiCharacters(text: string): string {
  if (!text) return '';
  return text.replace(/[\u0E00-\u0E7F]+/g, '');
}

/**
 * Extracts a self-contained HTML document from a Canvas model response
 * and returns a clean Khmer summary without raw code blocks dumped into chat.
 */
export function extractCanvasHtml(rawText: string): {
  html: string | null;
  summary: string;
} {
  const cleaned = stripThaiCharacters(rawText ?? '');
  if (!cleaned.trim()) {
    return { html: null, summary: '' };
  }

  // Match complete fenced ```html ... ``` block
  const fencedHtml = cleaned.match(/```(?:html|htm)\s*([\s\S]*?)```/i);
  if (fencedHtml && fencedHtml[1]) {
    const candidate = fencedHtml[1].trim();
    if (looksLikeHtmlDocument(candidate)) {
      const summary = cleaned
        .replace(fencedHtml[0], '')
        .replace(/```[\s\S]*?```/g, '')
        .trim();
      return {
        html: candidate,
        summary: summary || 'វេបសាយត្រូវបានបង្កើតរួចរាល់ — សូមមើលការបង្ហាញផ្ទាល់នៅផ្ទាំង Canvas។',
      };
    }
  }

  // Match raw <!doctype html> ... </html> fallback
  const rawDoc = cleaned.match(/((?:<!doctype\s+html[^>]*>|<html[\s>])[\s\S]*?<\/html>)/i);
  if (rawDoc && rawDoc[1]) {
    const candidate = rawDoc[1].trim();
    const summary = cleaned.replace(rawDoc[0], '').trim();
    return {
      html: candidate,
      summary: summary || 'វេបសាយត្រូវបានបង្កើតរួចរាល់ — សូមមើលការបង្ហាញផ្ទាល់នៅផ្ទាំង Canvas។',
    };
  }

  // While streaming, hide partial fenced code block so raw HTML never flashes in chat
  const openFenceIndex = cleaned.search(/```(?:html|htm)?/i);
  if (openFenceIndex >= 0) {
    const beforeFence = cleaned.slice(0, openFenceIndex).trim();
    return {
      html: null,
      summary: beforeFence || 'កំពុងបង្កើតវេបសាយផ្ទាល់នៅផ្ទាំង Canvas…',
    };
  }

  return { html: null, summary: cleaned.trim() };
}

function looksLikeHtmlDocument(text: string): boolean {
  return /<!doctype\s+html|<html[\s>]|<body[\s>]|<div[\s>]|<main[\s>]|<section[\s>]/i.test(text);
}

/**
 * Ensures any HTML snippet rendered inside the sandboxed iframe is wrapped as a full document.
 */
export function ensureFullHtmlDocument(snippet: string): string {
  const trimmed = stripThaiCharacters(snippet ?? '').trim();
  if (!trimmed) return '';
  if (/<!doctype\s+html|<html[\s>]/i.test(trimmed)) {
    return trimmed;
  }
  return `<!doctype html>
<html lang="km">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Canvas Preview</title>
</head>
<body>
${trimmed}
</body>
</html>`;
}

/**
 * Validates plain-text reference files that can be attached in Canvas mode.
 */
const ALLOWED_TEXT_EXTENSIONS = ['.txt', '.md', '.html', '.htm', '.css', '.js', '.json', '.csv'];
export const MAX_TEXT_ATTACHMENT_BYTES = 100 * 1024;

export function isTextReferenceFile(fileName: string, mimeType: string): boolean {
  const lower = (fileName ?? '').toLowerCase();
  if (ALLOWED_TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return (
    mimeType === 'text/plain' ||
    mimeType === 'text/markdown' ||
    mimeType === 'text/html' ||
    mimeType === 'text/css' ||
    mimeType === 'text/javascript' ||
    mimeType === 'application/json'
  );
}
