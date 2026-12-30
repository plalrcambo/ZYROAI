export interface CodeIssue {
  blockIndex: number;
  language: string;
  message: string;
  snippet?: string;
}

export interface FencedCodeBlock {
  language: string;
  code: string;
  index: number;
}

export interface CodeVerifyResult {
  ok: boolean;
  issues: CodeIssue[];
  checkedBlocks: number;
}

const JS_LIKE_LANGS = new Set(['js', 'javascript', 'jsx', 'mjs', 'cjs', 'ts', 'typescript', 'tsx', 'mts', 'cts']);
const JSON_LANGS = new Set(['json']);
const PY_LANGS = new Set(['py', 'python']);
const HTML_LANGS = new Set(['html', 'htm']);
const SVG_LANGS = new Set(['svg']);
const CSS_LANGS = new Set(['css', 'scss', 'less']);

export function extractFencedCodeBlocks(markdown: string): FencedCodeBlock[] {
  const blocks: FencedCodeBlock[] = [];
  const regex = /```([a-zA-Z0-9_+-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(markdown)) !== null) {
    blocks.push({
      language: (match[1] ?? '').trim().toLowerCase(),
      code: match[2] ?? '',
      index: idx,
    });
    idx += 1;
  }
  return blocks;
}

/**
 * Strips comments and string literals (preserving newlines) so bracket/token
 * checks never trigger false positives on text inside quotes or comments.
 */
function stripJsStringsAndComments(code: string): string {
  let out = '';
  const n = code.length;
  let i = 0;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1] ?? '';

    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      if (end === -1) {
        return out + '/*UNCLOSED_COMMENT*/';
      }
      while (i < end + 2) {
        out += code[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out += ' ';
      i += 1;
      while (i < n) {
        if (code[i] === '\\' && i + 1 < n) {
          out += '  ';
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          out += ' ';
          i += 1;
          break;
        }
        out += code[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '`') {
      out += ' ';
      i += 1;
      let exprDepth = 0;
      while (i < n) {
        if (exprDepth === 0) {
          if (code[i] === '\\' && i + 1 < n) {
            out += '  ';
            i += 2;
            continue;
          }
          if (code[i] === '$' && code[i + 1] === '{') {
            out += '${';
            exprDepth = 1;
            i += 2;
            continue;
          }
          if (code[i] === '`') {
            out += ' ';
            i += 1;
            break;
          }
          out += code[i] === '\n' ? '\n' : ' ';
          i += 1;
        } else {
          const ec = code[i];
          if (ec === '{') exprDepth += 1;
          else if (ec === '}') exprDepth -= 1;
          if (exprDepth === 0) {
            out += '}';
            i += 1;
            continue;
          }
          if (ec === '"' || ec === "'") {
            const q = ec;
            out += ' ';
            i += 1;
            while (i < n) {
              if (code[i] === '\\' && i + 1 < n) {
                out += '  ';
                i += 2;
                continue;
              }
              if (code[i] === q) {
                out += ' ';
                i += 1;
                break;
              }
              out += code[i] === '\n' ? '\n' : ' ';
              i += 1;
            }
            continue;
          }
          out += ec;
          i += 1;
        }
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function stripPythonStringsAndComments(code: string): string {
  let out = '';
  const n = code.length;
  let i = 0;
  while (i < n) {
    const ch = code[i];
    if (ch === '#') {
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (code.startsWith('"""', i) || code.startsWith("'''", i)) {
      const q = code.slice(i, i + 3);
      const end = code.indexOf(q, i + 3);
      const stop = end === -1 ? n : end + 3;
      while (i < stop) {
        out += code[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      out += ' ';
      i += 1;
      while (i < n) {
        if (code[i] === '\\' && i + 1 < n) {
          out += '  ';
          i += 2;
          continue;
        }
        if (code[i] === q) {
          out += ' ';
          i += 1;
          break;
        }
        out += code[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function checkBalancedDelimiters(stripped: string): string | null {
  const stack: Array<{ ch: string; expected: string }> = [];
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const closers = new Set([')', '}', ']']);

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (pairs[ch]) {
      stack.push({ ch, expected: pairs[ch] });
    } else if (closers.has(ch)) {
      const top = stack.pop();
      if (!top) return `Unexpected closing "${ch}" with no matching opener.`;
      if (top.expected !== ch) {
        return `Mismatched delimiter: expected "${top.expected}" to close "${top.ch}" but found "${ch}".`;
      }
    }
  }
  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return `Unclosed "${unclosed.ch}" — missing "${unclosed.expected}".`;
  }
  return null;
}

function checkJsLikeBlock(block: FencedCodeBlock): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const stripped = stripJsStringsAndComments(block.code);

  if (stripped.includes('/*UNCLOSED_COMMENT*/')) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: 'Unclosed /* block comment.',
    });
    return issues;
  }

  // Catch double-dot member access like (a*a + b*b)..toFixed or obj..prop (not spread ...)
  const doubleDotMatch = stripped.match(/([)\w\]])\s*(?<!\.)\.\.(?!\.)\s*([A-Za-z_$][A-Za-z0-9_$]*)/);
  if (doubleDotMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Syntax error: double dot ".." before "${doubleDotMatch[2]}" (should be a single ".").`,
      snippet: doubleDotMatch[0].trim(),
    });
  }

  // Catch broken Express response shorthand like return.status(400) or return.json(...)
  const returnDotMatch = stripped.match(/\breturn\s*\.\s*(status|json|send|end|redirect|setHeader)\s*\(/);
  if (returnDotMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Syntax error: "return.${returnDotMatch[1]}(" is missing the response object (should be "return res.${returnDotMatch[1]}(").`,
      snippet: returnDotMatch[0].trim(),
    });
  }

  // Check balanced brackets (skip partial HTML snippets that contain raw template placeholders)
  if (!/^\s*</.test(block.code)) {
    const balErr = checkBalancedDelimiters(stripped);
    if (balErr) {
      issues.push({
        blockIndex: block.index,
        language: block.language,
        message: balErr,
      });
    }
  }

  // Catch invalid HTML entity leaking outside strings/comments into JS expressions (e.g., c&sup2; = ...)
  const entityOutsideMatch = stripped.match(/[A-Za-z0-9]&(?:sup2|sup3|times|divide|nbsp|lt|gt);/);
  if (entityOutsideMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `HTML entity "${entityOutsideMatch[0]}" appears inside JavaScript/TypeScript code outside a string literal.`,
      snippet: entityOutsideMatch[0],
    });
  }

  // Catch empty variable assignment like `const x = ;` or `let y = ;`
  const emptyAssignMatch = stripped.match(/\b(?:const|let|var)\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=\s*;/);
  if (emptyAssignMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Syntax error: missing value on the right-hand side of assignment "${emptyAssignMatch[0].trim()}".`,
      snippet: emptyAssignMatch[0].trim(),
    });
  }

  // Catch common DOM / console typos that break runtime immediately
  const consoleTypoMatch = stripped.match(/\bconsole\.(lag|lgo|olg|eror|war)\s*\(/);
  if (consoleTypoMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Typo: "console.${consoleTypoMatch[1]}(" is not a valid method (did you mean "console.log", "console.error", or "console.warn"?).`,
      snippet: consoleTypoMatch[0].trim(),
    });
  }

  const domTypoMatch = stripped.match(/\bdocument\.(getElementByID|queryselector|getElementsByClassname)\s*\(/);
  if (domTypoMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Wrong DOM method casing: "document.${domTypoMatch[1]}(" (use getElementById / querySelector / getElementsByClassName).`,
      snippet: domTypoMatch[0].trim(),
    });
  }

  const eventTypoMatch = stripped.match(/\.addEventListner\s*\(/);
  if (eventTypoMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: 'Typo: ".addEventListner(" should be ".addEventListener(".',
      snippet: eventTypoMatch[0].trim(),
    });
  }

  return issues;
}

function checkJsonBlock(block: FencedCodeBlock): CodeIssue[] {
  const trimmed = block.code.trim();
  if (!trimmed) return [];
  // Ignore JSON examples containing intentional ellipsis comments
  if (/^\s*\/\//m.test(trimmed) || trimmed.includes('...')) return [];
  try {
    JSON.parse(trimmed);
    return [];
  } catch (err) {
    return [
      {
        blockIndex: block.index,
        language: 'json',
        message: `Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}`,
      },
    ];
  }
}

function checkPythonBlock(block: FencedCodeBlock): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const stripped = stripPythonStringsAndComments(block.code);

  const balErr = checkBalancedDelimiters(stripped);
  if (balErr) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: balErr,
    });
  }

  const jsOpMatch = stripped.match(/(?:===|!==|&&|\|\|)/);
  if (jsOpMatch) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Invalid Python operator "${jsOpMatch[0]}" (use ==, !=, and, or).`,
      snippet: jsOpMatch[0],
    });
  }

  return issues;
}

function stripHtmlComments(code: string): string {
  return code.replace(/<!--[\s\S]*?-->/g, '');
}

function checkHtmlTagBalance(
  cleaned: string,
  tags: string[],
  block: FencedCodeBlock
): CodeIssue[] {
  const issues: CodeIssue[] = [];
  for (const tag of tags) {
    const openRe = new RegExp(`<${tag}(?:\\s[^>]*)?>`, 'gi');
    const closeRe = new RegExp(`</${tag}\\s*>`, 'gi');
    const openMatches = cleaned.match(openRe) ?? [];
    const selfClosingCount = openMatches.filter((m) => /\/>\s*$/.test(m)).length;
    const opens = openMatches.length - selfClosingCount;
    const closes = (cleaned.match(closeRe) ?? []).length;
    if (opens > closes) {
      issues.push({
        blockIndex: block.index,
        language: block.language,
        message: `Unclosed <${tag}> tag in ${block.language.toUpperCase()} (${opens} opened, ${closes} closed).`,
      });
    } else if (closes > opens) {
      issues.push({
        blockIndex: block.index,
        language: block.language,
        message: `Unexpected closing </${tag}> tag in ${block.language.toUpperCase()} (${opens} opened, ${closes} closed).`,
      });
    }
  }
  return issues;
}

function checkHtmlBlock(block: FencedCodeBlock): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const cleaned = stripHtmlComments(block.code);

  // If this looks like a full HTML document, require closing </html>
  if (/<html(?:\s|>)/i.test(cleaned) && !/<\/html\s*>/i.test(cleaned)) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: 'Full HTML document is missing closing </html> tag.',
    });
  }

  issues.push(...checkHtmlTagBalance(cleaned, ['script', 'style', 'div', 'svg'], block));

  // Verify inline <script> blocks for basic JS syntax bugs
  const scriptRegex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(cleaned)) !== null) {
    const innerScript = (match[1] ?? '').trim();
    if (!innerScript) continue;
    const scriptIssues = checkJsLikeBlock({
      index: block.index,
      language: 'javascript',
      code: innerScript,
    });
    for (const si of scriptIssues) {
      issues.push({
        ...si,
        language: block.language,
        message: `Inline <script> error: ${si.message}`,
      });
    }
  }

  // Verify inline <style> blocks for balanced CSS braces
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  while ((match = styleRegex.exec(cleaned)) !== null) {
    const innerCss = (match[1] ?? '').trim();
    if (!innerCss) continue;
    const cssIssues = checkCssBlock({
      index: block.index,
      language: 'css',
      code: innerCss,
    });
    for (const ci of cssIssues) {
      issues.push({
        ...ci,
        language: block.language,
        message: `Inline <style> error: ${ci.message}`,
      });
    }
  }

  return issues;
}

function checkSvgBlock(block: FencedCodeBlock): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const cleaned = stripHtmlComments(block.code);

  if (/<svg(?:\s|>)/i.test(cleaned) && !/viewBox\s*=/i.test(cleaned)) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: 'SVG element is missing a viewBox attribute for crisp responsive scaling.',
    });
  }

  issues.push(...checkHtmlTagBalance(cleaned, ['svg', 'g', 'defs'], block));
  return issues;
}

function stripCssCommentsAndStrings(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
}

function checkCssBlock(block: FencedCodeBlock): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const stripped = stripCssCommentsAndStrings(block.code);
  let depth = 0;
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth < 0) {
        issues.push({
          blockIndex: block.index,
          language: block.language,
          message: 'Unexpected closing "}" in CSS with no matching "{".',
        });
        return issues;
      }
    }
  }
  if (depth > 0) {
    issues.push({
      blockIndex: block.index,
      language: block.language,
      message: `Unclosed "{" in CSS (${depth} unclosed block${depth > 1 ? 's' : ''}).`,
    });
  }
  return issues;
}

/**
 * Checks fenced code blocks inside a markdown response for real, machine-detectable
 * syntax bugs so the server can automatically run targeted self-repair passes.
 */
export function verifyMarkdownCodeBlocks(markdown: string): CodeVerifyResult {
  const blocks = extractFencedCodeBlocks(markdown);
  const issues: CodeIssue[] = [];

  for (const block of blocks) {
    if (JS_LIKE_LANGS.has(block.language)) {
      issues.push(...checkJsLikeBlock(block));
    } else if (JSON_LANGS.has(block.language)) {
      issues.push(...checkJsonBlock(block));
    } else if (PY_LANGS.has(block.language)) {
      issues.push(...checkPythonBlock(block));
    } else if (HTML_LANGS.has(block.language)) {
      issues.push(...checkHtmlBlock(block));
    } else if (SVG_LANGS.has(block.language)) {
      issues.push(...checkSvgBlock(block));
    } else if (CSS_LANGS.has(block.language)) {
      issues.push(...checkCssBlock(block));
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    checkedBlocks: blocks.length,
  };
}
