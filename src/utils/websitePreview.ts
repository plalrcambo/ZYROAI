export interface ImageDimensions {
  width: number;
  height: number;
  aspectLabel: string;
}

const PORTRAIT_PROMPT_REGEX =
  /(?:\b9\s*:\s*16\b|\bportrait\b|\bvertical\b|phone\s+wallpaper|mobile\s+wallpaper|\bstory\b|\breel\b|\bposter\b|\bflyer\b|បញ្ឈរ|ផូស្ទ័រ)/i;

const SQUARE_PROMPT_REGEX =
  /(?:\b1\s*:\s*1\b|\bsquare\b|\bavatar\b|profile\s+pic|profile\s+photo|\bicon\b|\blogo\b|ការ៉េ|ឡូហ្គោ|ឡូហ្គូ)/i;

const WIDESCREEN_PROMPT_REGEX =
  /(?:\b16\s*:\s*9\b|\blandscape\b|\bwidescreen\b|\bbanner\b|\bthumbnail\b|\byoutube\b|desktop\s+wallpaper|\bwallpaper\b|\bhero\s+image\b|\bcover\b|ផ្តេក|បដា)/i;

/**
 * Picks optimal generation dimensions matching the requested aspect ratio in Khmer or English.
 */
export function resolveImageDimensions(prompt: string): ImageDimensions {
  const clean = (prompt ?? '').trim();
  if (PORTRAIT_PROMPT_REGEX.test(clean)) {
    return { width: 768, height: 1024, aspectLabel: '3:4 Portrait' };
  }
  if (SQUARE_PROMPT_REGEX.test(clean)) {
    return { width: 1024, height: 1024, aspectLabel: '1:1 Square' };
  }
  if (WIDESCREEN_PROMPT_REGEX.test(clean)) {
    return { width: 1280, height: 720, aspectLabel: '16:9 Wide' };
  }
  return { width: 1024, height: 768, aspectLabel: '4:3' };
}

/**
 * Returns true when a fenced code block can be rendered live as a real website or SVG preview.
 */
export function isPreviewableWebCode(language: string, code: string): boolean {
  const lang = (language ?? '').trim().toLowerCase();
  const body = (code ?? '').trim();
  if (!body || body.length < 24) return false;
  if (lang === 'html' || lang === 'htm') {
    return /<[a-z][\s\S]*>/i.test(body);
  }
  if (lang === 'svg') {
    return /<svg[\s\S]*>/i.test(body);
  }
  return false;
}

/**
 * Wraps full HTML documents, partial HTML fragments, or raw SVG code
 * into a self-contained responsive HTML5 document suitable for a sandboxed iframe.
 */
export function buildPreviewDocument(language: string, code: string): string {
  const lang = (language ?? '').trim().toLowerCase();
  const body = (code ?? '').trim();

  if (lang === 'svg' || (/^<svg[\s>]/i.test(body) && !/<!doctype\s+html|<html[\s>]/i.test(body))) {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html, body { margin: 0; padding: 16px; min-height: 100%; box-sizing: border-box; background: #F8FAFC; display: flex; align-items: center; justify-content: center; }
  svg { max-width: 100%; max-height: calc(100vh - 32px); height: auto; display: block; }
</style>
</head>
<body>${body}</body>
</html>`;
  }

  if (/<!doctype\s+html|<html[\s>]/i.test(body)) {
    if (!/<meta[^>]+name=["']viewport["']/i.test(body) && /<head[\s>]/i.test(body)) {
      return body.replace(
        /<head([^>]*)>/i,
        '<head$1><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />'
      );
    }
    return body;
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
<style>
  body { margin: 0; font-family: 'Plus Jakarta Sans', 'Kantumruy Pro', system-ui, sans-serif; color: #0F172A; background: #FFFFFF; }
</style>
</head>
<body>
${body}
</body>
</html>`;
}
