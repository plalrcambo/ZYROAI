/**
 * Utilities for detecting document-worthy assistant replies and exporting them
 * cleanly as Markdown (.md), plain text (.txt), or printable HTML (.html).
 */

export interface ExportableDocument {
  title: string;
  filenameBase: string;
  markdown: string;
  /** When the assistant emitted a full runnable HTML document fenced block, expose it directly. */
  rawHtmlBlock: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugifyFilename(title: string): string {
  const cleaned = title
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .slice(0, 48)
    .replace(/\s+/g, '-');
  return cleaned || 'zyroai-document';
}

export function extractFullHtmlCodeBlock(markdown: string): string | null {
  const regex = /```(?:html|htm)[ \t]*\r?\n([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const code = (match[1] ?? '').trim();
    if (/<!doctype\s+html/i.test(code) || /<html(?:\s|>)/i.test(code)) {
      return code;
    }
  }
  return null;
}

export function extractDocumentTitle(markdown: string): string {
  const headingMatch = markdown.match(/^\s*#{1,3}\s+(.+)$/m);
  if (headingMatch?.[1]) {
    return headingMatch[1].replace(/[*_`~]/g, '').trim().slice(0, 72);
  }
  const firstLine = markdown
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('```') && !l.startsWith(':::'));
  if (firstLine) {
    return firstLine.replace(/[#*_`~]/g, '').trim().slice(0, 64);
  }
  return 'ZYROAI Document';
}

/**
 * Returns true when an assistant reply contains a structured document, report,
 * full website HTML file, or substantial multi-section guide worth exporting or editing.
 */
export function isExportableDocumentReply(markdown: string, isDocumentPrompt = false): boolean {
  const clean = (markdown ?? '').trim();
  if (!clean) return false;
  if (extractFullHtmlCodeBlock(clean)) return true;
  if (isDocumentPrompt && clean.length >= 160) return true;
  const headingCount = (clean.match(/^\s*#{1,3}\s+/gm) ?? []).length;
  const hasTable = /^\s*\|.+\|\s*\n\s*\|[-:\s|]+\|/m.test(clean);
  return clean.length >= 420 && (headingCount >= 2 || hasTable);
}

export function buildExportableDocument(markdown: string): ExportableDocument {
  const title = extractDocumentTitle(markdown);
  return {
    title,
    filenameBase: slugifyFilename(title),
    markdown: markdown.trim(),
    rawHtmlBlock: extractFullHtmlCodeBlock(markdown),
  };
}

/**
 * Converts Markdown prose safely into clean printable HTML (with Google Sans Khmer font)
 * so users can open in a browser and print/save directly to PDF.
 */
export function buildPrintableHtmlDocument(title: string, markdown: string): string {
  const safeTitle = escapeHtml(title || 'ZYROAI Document');
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const bodyParts: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      bodyParts.push('</ul>');
      inList = false;
    }
  };

  const formatInline = (text: string) =>
    escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        bodyParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (trimmed === '---') {
      closeList();
      bodyParts.push('<hr />');
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const lvl = hMatch[1].length;
      bodyParts.push(`<h${lvl}>${escapeHtml(hMatch[2])}</h${lvl}>`);
      continue;
    }
    const liMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (liMatch) {
      if (!inList) {
        bodyParts.push('<ul>');
        inList = true;
      }
      bodyParts.push(`<li>${formatInline(liMatch[1])}</li>`);
      continue;
    }
    closeList();
    bodyParts.push(`<p>${formatInline(trimmed)}</p>`);
  }
  closeList();
  if (inCode && codeLines.length > 0) {
    bodyParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&family=Noto+Sans+Khmer:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    body {
      font-family: "Google Sans", "Noto Sans Khmer", system-ui, sans-serif;
      color: #111827;
      max-width: 820px;
      margin: 40px auto;
      padding: 0 24px 64px;
      line-height: 1.75;
      background: #ffffff;
    }
    h1 { font-size: 1.8rem; margin: 0 0 12px; color: #0f172a; }
    h2 { font-size: 1.32rem; margin: 28px 0 8px; color: #1e3a8a; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
    h3 { font-size: 1.08rem; margin: 20px 0 6px; color: #111827; }
    p { margin: 10px 0; }
    ul { padding-left: 22px; margin: 10px 0; }
    li { margin: 6px 0; }
    hr { border: none; border-top: 1px solid #e5e7eb; margin: 24px 0; }
    pre {
      background: #0f172a;
      color: #f8fafc;
      padding: 16px;
      border-radius: 12px;
      overflow-x: auto;
      font-size: 0.88rem;
      line-height: 1.55;
    }
    @media print {
      body { margin: 0; max-width: none; }
    }
  </style>
</head>
<body>
${bodyParts.join('\n')}
</body>
</html>`;
}
