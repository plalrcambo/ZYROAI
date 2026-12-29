import type { FlashcardItem, QuizQuestion } from '../types';
import type { TaskSpecialty } from './chatMemory';

export interface FollowUpBranch {
  label: string;
  prompt: string;
}

export interface ParsedTutorBlocks {
  bodyMarkdown: string;
  summaryText: string | null;
  branches: FollowUpBranch[];
  quizItems: QuizQuestion[];
  flashcards: FlashcardItem[];
}

const EXPLICIT_ANSWER_REVEAL_REGEX =
  /(មើលចម្លើយពេញលេញ|បង្ហាញចម្លើយពេញ|ដោះស្រាយពេញលេញ|សូមប្រាប់ចម្លើយពេញ|ឆ្លើយពេញ|ផ្ទៀងផ្ទាត់ចម្លើយ|បង្ហាញចម្លើយចុងក្រោយ|full\s+solution|complete\s+solution|show\s+(?:the\s+)?(?:final\s+)?answer|reveal\s+(?:the\s+)?answer|check\s+my\s+answer|step\s+by\s+step\s+answer)/i;

const MATH_HOMEWORK_REGEX =
  /(ដោះស្រាយ|លំហាត់|គណនា|រកតម្លៃ|រក\s+[xyzab](?:\s|$|[?,.:។=])|សមីការ|វិសមីការ|អាំងតេក្រាល|ដេរីវេ|លីមីត|លោការីត|អ៊ិចស្ប៉ូណង់ស្យែល|ត្រីកោណមាត្រ|វ៉ិចទ័រ|ប្រូបាប|ស្ថិតិ|ធរណីមាត្រ|រូបវិទ្យា|គីមីវិទ្យា|គណិត|\bsolve\b|\bcalculate\b|\bfind\s+[xyz]\b|\bequation\b|\bintegral\b|\bderivative\b|\blimit\b|\bquadratic\b|\bmatrix\b|\bprobability\b|physics\s+problem|chemistry\s+problem|math\s+problem|[0-9a-z]\s*\^\s*[0-9a-z]|[a-z0-9]\s*[\+\-\*\/]\s*[a-z0-9]+\s*=\s*[-+]?[0-9a-z]|[0-9]+\s+[\+\-\*\/]\s+[0-9]+\s+[\+\-\*\/]\s+[0-9]+|[∫∑√πθΔ])/i;

/**
 * Returns true when a prompt looks like a math/science homework problem that should use
 * Guided Socratic Coach mode (advice, formula, partial substitution, NOT dumping the final answer)
 * so students genuinely learn and understand instead of blindly copying.
 */
export function isMathHomeworkPrompt(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (EXPLICIT_ANSWER_REVEAL_REGEX.test(clean)) return false;
  return MATH_HOMEWORK_REGEX.test(clean);
}

/**
 * Checks whether a user prompt explicitly requested full solution reveal.
 */
export function isExplicitAnswerReveal(text: string): boolean {
  return EXPLICIT_ANSWER_REVEAL_REGEX.test((text ?? '').trim());
}

const LATEX_COMMAND_NAMES = new Set([
  'int', 'iint', 'iiint', 'oint', 'frac', 'dfrac', 'tfrac', 'cfrac', 'sqrt',
  'sum', 'prod', 'coprod', 'lim', 'limsup', 'liminf', 'inf', 'sup', 'max', 'min',
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh',
  'arcsin', 'arccos', 'arctan', 'arccot', 'arcsec', 'arccsc', 'ln', 'log', 'exp',
  'pi', 'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta',
  'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'rho', 'sigma',
  'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
  'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Phi', 'Psi', 'Omega',
  'infty', 'partial', 'nabla', 'forall', 'exists', 'nexists', 'in', 'notin',
  'subset', 'subseteq', 'supset', 'supseteq', 'cup', 'cap', 'emptyset', 'varnothing',
  'cdot', 'cdots', 'ldots', 'vdots', 'ddots', 'dots', 'times', 'div', 'pm', 'mp',
  'leq', 'le', 'geq', 'ge', 'neq', 'ne', 'approx', 'equiv', 'sim', 'simeq', 'propto',
  'implies', 'iff', 'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'rightarrow', 'leftarrow',
  'to', 'mapsto', 'perp', 'parallel', 'angle', 'triangle', 'circ', 'degree',
  'left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'text', 'textbf', 'textit',
  'mathrm', 'mathbf', 'mathit', 'mathcal', 'mathbb', 'operatorname',
  'vec', 'bar', 'hat', 'tilde', 'dot', 'ddot', 'overline', 'underline',
  'binom', 'choose', 'quad', 'qquad', 'neg', 'land', 'lor', 'mod', 'bmod', 'pmod',
  'displaystyle', 'textstyle', 'begin', 'end', 'matrix', 'pmatrix', 'bmatrix', 'cases',
  'det', 'dim', 'ker', 'deg', 'gcd', 'lcm', 'arg',
]);

const BARE_LATEX_CMD_REGEX = /\\([a-zA-Z]+)/g;
const PROSE_WORD_WHITELIST = new Set([
  'dx', 'du', 'dy', 'dt', 'dz', 'ds', 'dr', 'dtheta', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan', 'arcsec', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp',
  'lim', 'max', 'min', 'mod', 'and', 'or',
]);

function hasKnownLatexCommand(segment: string): boolean {
  BARE_LATEX_CMD_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = BARE_LATEX_CMD_REGEX.exec(segment)) !== null) {
    if (LATEX_COMMAND_NAMES.has(m[1])) return true;
  }
  return false;
}

function isPureMathChar(ch: string): boolean {
  return /[A-Za-z0-9_^{}()[\]|+\-*/=.,<>!\\]/.test(ch);
}

function isProseStopWord(word: string): boolean {
  const lower = word.toLowerCase();
  if (lower.length < 3) return false;
  if (PROSE_WORD_WHITELIST.has(lower)) return false;
  return /^[a-z]+$/i.test(word);
}

/**
 * Wraps bare LaTeX commands (e.g. `u = \cos x`, `\int \frac{1}{1+u^2} du`, `\arctan(1) - \arctan(-1)`)
 * inside `$...$` when the AI emits formulas without math delimiters inside quiz/flashcard JSON.
 * Existing `$...$`, `$$...$$`, and `` `...` `` spans are preserved verbatim.
 */
export function autoWrapBareLatex(text: string): string {
  if (!text || !text.includes('\\')) return text;

  const protectedParts = text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$|`[^`]*`)/g);
  return protectedParts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // already math or inline code
      if (!hasKnownLatexCommand(part)) return part;

      // Expand around each known LaTeX command span without crossing Khmer/Unicode or prose words
      let out = '';
      let cursor = 0;
      const len = part.length;

      while (cursor < len) {
        BARE_LATEX_CMD_REGEX.lastIndex = cursor;
        const m = BARE_LATEX_CMD_REGEX.exec(part);
        if (!m) {
          out += part.slice(cursor);
          break;
        }
        if (!LATEX_COMMAND_NAMES.has(m[1])) {
          out += part.slice(cursor, m.index + m[0].length);
          cursor = m.index + m[0].length;
          continue;
        }

        // Expand left across math tokens (e.g. `u = ` or `-` before `\sin`)
        let start = m.index;
        while (start > cursor) {
          const prevCh = part[start - 1];
          if (prevCh === ' ' || prevCh === '\t') {
            // Look ahead past spaces for a math token or short identifier (`u =`, `2x +`, etc.)
            let peek = start - 1;
            while (peek > cursor && (part[peek - 1] === ' ' || part[peek - 1] === '\t')) peek--;
            if (peek <= cursor) break;
            const tokenEnd = peek;
            while (peek > cursor && /[A-Za-z0-9_^{}()[\]|+\-*/=.,]/.test(part[peek - 1])) peek--;
            const token = part.slice(peek, tokenEnd);
            if (!token) break;
            // Allow `=` or operators or single/double math letters or numbers, skip English prose words
            if (/^[A-Za-z]+$/.test(token) && isProseStopWord(token)) break;
            start = peek;
          } else if (isPureMathChar(prevCh)) {
            start--;
          } else {
            break;
          }
        }

        // Expand right across math tokens, `\cmd{...}`, `dx`, `+ C`, `= \frac{...}{...}`
        let end = m.index + m[0].length;
        let braceDepth = 0;
        while (end < len) {
          const ch = part[end];
          if (ch === '{') {
            braceDepth++;
            end++;
            continue;
          }
          if (ch === '}') {
            if (braceDepth > 0) braceDepth--;
            end++;
            continue;
          }
          if (braceDepth > 0) {
            if (/[\u1780-\u17FF]/.test(ch)) break;
            end++;
            continue;
          }
          if (ch === '\\') {
            // Include chained LaTeX command
            const nextCmd = part.slice(end).match(/^\\[a-zA-Z]+/);
            if (nextCmd) {
              end += nextCmd[0].length;
              continue;
            }
            // Escaped spacing/symbol inside math
            if (end + 1 < len && /[,;! ]/.test(part[end + 1])) {
              end += 2;
              continue;
            }
            break;
          }
          if (ch === ' ' || ch === '\t') {
            let peek = end;
            while (peek < len && (part[peek] === ' ' || part[peek] === '\t')) peek++;
            if (peek >= len) break;
            if (part[peek] === '\\') {
              end = peek;
              continue;
            }
            if (/[\u1780-\u17FF]/.test(part[peek])) break;
            if (/[0-9+\-*/=^<>|()[\]]/.test(part[peek])) {
              end = peek;
              continue;
            }
            const nextWord = part.slice(peek).match(/^[A-Za-z]+/)?.[0] ?? '';
            if (nextWord) {
              if (isProseStopWord(nextWord)) break;
              // Single-letter or short math symbol (x, u, C, dx, du)
              end = peek + nextWord.length;
              continue;
            }
            break;
          }
          if (isPureMathChar(ch)) {
            if (ch === '?' || ch === ':' || ch === ';') break;
            end++;
            continue;
          }
          break;
        }

        // Trim dangling trailing punctuation/whitespace outside math
        while (end > start && /[\s.,:៖។]/.test(part[end - 1])) {
          // Keep `dx`, `}` etc.; only trim trailing sentence punctuation
          end--;
        }
        // Trim dangling leading whitespace
        while (start < end && /\s/.test(part[start])) start++;

        // Guard against leading `(`/`[` mismatch only if it's outside; keep simple
        const mathSlice = part.slice(start, end).trim();
        out += part.slice(cursor, start);
        if (mathSlice && hasKnownLatexCommand(mathSlice)) {
          out += `$${mathSlice}$`;
        } else {
          out += part.slice(start, end);
        }
        cursor = end;
      }

      return out;
    })
    .join('');
}

/**
 * Normalizes math delimiters so KaTeX NEVER explodes into giant red error walls alongside Khmer prose:
 * 1. Converts `\[...\]` / `\(...\)` to `$$...$$` / `$...$`.
 * 2. Leaves fenced code blocks & inline code untouched.
 * 3. Detects desynced `$$...$$` pairs that accidentally swallowed Khmer sentences or markdown headings
 *    (`###`, `---`, lists) and unwraps the broken outer `$$` instead of turning the whole reply red.
 * 4. Moves stray Khmer text cleanly outside valid math delimiters.
 * 5. Places every valid display `$$...$$` block cleanly on its own blank-line-separated lines.
 * 6. Strips any trailing unclosed `$$` (common while streaming) so math never leaks across prose.
 */
export function sanitizeMathKhmerOverlap(markdown: string): string {
  if (!markdown) return '';

  // Protect fenced code blocks and inline code spans from any math rewriting
  const codeSegments = markdown.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  return codeSegments
    .map((segment, segIdx) => {
      if (segIdx % 2 === 1) return segment; // code block or inline code

      // Convert standard LaTeX delimiters \[...\] and \(...\) when unambiguous
      let work = segment
        .replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => `\n\n$$\n${inner.trim()}\n$$\n\n`)
        .replace(/\\\(([^)\n]*?(?:\([^)\n]*\)[^)\n]*?)*)\\\)/g, (_m, inner: string) => `$${inner.trim()}$`);

      // Step 1: Left-to-right `$$` scanner that self-heals desynced delimiter pairs.
      // When a `$$...$$` span swallows Khmer prose or markdown headings (`###`, `---`),
      // drop ONLY the stray opening `$$` and keep scanning from the closing `$$`,
      // so every valid equation that follows still pairs and renders in KaTeX!
      const validDisplayBlocks: string[] = [];
      const stashDisplay = (formula: string): string => {
        const id = `@@ZYROMATH_${validDisplayBlocks.length}@@`;
        validDisplayBlocks.push(`\n\n$$\n${formula}\n$$\n\n`);
        return id;
      };

      const healed: string[] = [];
      let pos = 0;
      while (pos < work.length) {
        const openIdx = work.indexOf('$$', pos);
        if (openIdx === -1) {
          healed.push(work.slice(pos));
          break;
        }
        const closeIdx = work.indexOf('$$', openIdx + 2);
        if (closeIdx === -1) {
          // Lone unclosed `$$` (common mid-stream): emit text before & drop stray `$$`
          healed.push(work.slice(pos, openIdx));
          healed.push(work.slice(openIdx + 2));
          break;
        }

        const inner = work.slice(openIdx + 2, closeIdx).trim();
        const hasMarkdownStructure =
          /(?:^|\n|\s)#{1,6}\s|(?:^|\s)---\s*(?:\n|\s|$)|(?:^|\n)\s*[-*•]\s/.test(inner);
        const khmerCount = (inner.replace(/\\text\{[^}]*\}/g, '').match(/[\u1780-\u17FF]/g) ?? []).length;

        if (!inner) {
          healed.push(work.slice(pos, openIdx));
          pos = closeIdx + 2;
          continue;
        }

        if (hasMarkdownStructure || khmerCount > 14) {
          // Drop ONLY the stray opening `$$`; re-scan from `closeIdx` so `closeIdx` can open the next real equation!
          healed.push(work.slice(pos, openIdx));
          healed.push('\n\n');
          healed.push(work.slice(openIdx + 2, closeIdx));
          healed.push('\n\n');
          pos = closeIdx;
          continue;
        }

        healed.push(work.slice(pos, openIdx));
        if (!/[\u1780-\u17FF]/.test(inner)) {
          healed.push(stashDisplay(inner));
        } else {
          // Small Khmer word slipped inside valid formula: pull Khmer outside cleanly
          const khmerBits = inner.match(/[\u1780-\u17FF][\u1780-\u17FF\s,.:៖។!?]*/g) ?? [];
          const label = khmerBits.map((s) => s.trim()).filter(Boolean).join(' ');
          const cleanedInner = inner
            .replace(/\\text\{\s*([\u1780-\u17FF][^}]*)\s*\}/g, ' ')
            .replace(/[\u1780-\u17FF]+/g, ' ')
            .replace(/\(\s*\)/g, ' ')
            .replace(/\\quad\s*(?=$|\\)/g, ' ')
            .replace(/\\[,;!]\s*(?=$)/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();
          if (!cleanedInner) {
            healed.push(label);
          } else {
            healed.push(`${stashDisplay(cleanedInner)}${label ? `**${label}**\n\n` : ''}`);
          }
        }
        pos = closeIdx + 2;
      }

      work = healed.join('');

      // Step 2: Strip any orphaned lone `$$` left over
      work = work.replace(/\$\$/g, '');

      // Step 3: Clean Khmer accidentally placed inside single-line `$...$`
      work = work.replace(/\$([^$\n]+?)\$/g, (full, inner: string) => {
        if (!/[\u1780-\u17FF]/.test(inner)) return full;
        const khmerCount = (inner.replace(/\\text\{[^}]*\}/g, '').match(/[\u1780-\u17FF]/g) ?? []).length;
        const khmerBits = inner.match(/[\u1780-\u17FF][\u1780-\u17FF\s,.:៖។!?]*/g) ?? [];
        const label = khmerBits.map((s) => s.trim()).filter(Boolean).join(' ');
        const cleanedInner = inner
          .replace(/\\text\{\s*([\u1780-\u17FF][^}]*)\s*\}/g, ' ')
          .replace(/[\u1780-\u17FF]+/g, ' ')
          .replace(/\(\s*\)/g, ' ')
          .replace(/\\quad\s*(?=$|\\)/g, ' ')
          .replace(/\\[,;!]\s*(?=$)/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();

        if (!cleanedInner) return label;
        if (khmerCount > 14 && !hasKnownLatexCommand(cleanedInner)) return inner;
        return `$${cleanedInner}$${label ? ` ${label}` : ''}`;
      });

      // Step 4: Restore validated display math blocks
      work = work.replace(/@@ZYROMATH_(\d+)@@/g, (_m, idxStr: string) => {
        return validDisplayBlocks[Number(idxStr)] ?? '';
      });

      // Collapse excessive blank lines introduced around display blocks
      return work.replace(/\n{3,}/g, '\n\n');
    })
    .join('');
}

/**
 * Repairs unescaped single backslashes inside JSON strings produced by LLMs emitting LaTeX
 * (e.g. `\frac` -> `\\frac`, `\text` -> `\\text`, `\int` -> `\\int`, `\cos` -> `\\cos`).
 */
function repairJsonLatexEscapes(raw: string): string {
  // Replace single backslash before any LaTeX command letter sequence (2+ letters)
  // while leaving already-escaped `\\` and valid JSON escapes (`\"`, `\/`, `\uXXXX`) alone.
  return raw.replace(/\\\\|\\([a-zA-Z]+(?![0-9a-fA-F]{4}))/g, (match, word: string | undefined) => {
    if (!word) return match; // already `\\`
    if (word.length >= 2 && LATEX_COMMAND_NAMES.has(word)) {
      return `\\\\${word}`;
    }
    // Single-letter escapes like `\n`, `\t`, `\r`, `\b`, `\f` followed immediately by letters of a LaTeX command
    if (/^(?:frac|dfrac|tfrac|forall|theta|text|textbf|textit|times|tan|tanh|tau|tilde|to|triangle|right|rho|beta|bar|begin|binom|big|Big|bmod|nabla|neq|ne|not|notin|nu|nexists)\b/.test(word)) {
      return `\\\\${word}`;
    }
    if (word.length === 1 && 'ntrbrf'.includes(word)) return match;
    return `\\\\${word}`;
  });
}

function restoreAccidentalControlChars(value: string): string {
  return value
    .replace(/\x0c(rac|orall)/g, '\\f$1') // \f + rac => \frac
    .replace(/\x09(ext|heta|imes|an|anh|au|ilde|o\b|riangle|frac)/g, '\\t$1') // \t + ext => \text
    .replace(/\x08(eta|ar|egin|inom|ig|mod)/g, '\\b$1') // \b + eta => \beta
    .replace(/\x0d(ight|ho)/g, '\\r$1'); // \r + ight => \right
}

function parseJsonArraySafe(raw: string): unknown[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const candidates = [cleaned, repairJsonLatexEscapes(cleaned)];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // try repaired candidate
    }
  }
  return [];
}

function normalizeStudyText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return autoWrapBareLatex(restoreAccidentalControlChars(value).trim());
}

/**
 * Extracts optional structured `:::summary`, `:::branches`, `:::quiz`, and `:::flashcards`
 * blocks emitted by ZYROAI and hides incomplete markers while streaming.
 */
export function parseTutorBlocks(rawMarkdown: string): ParsedTutorBlocks {
  if (!rawMarkdown) {
    return { bodyMarkdown: '', summaryText: null, branches: [], quizItems: [], flashcards: [] };
  }

  let working = rawMarkdown;
  let summaryText: string | null = null;
  const branches: FollowUpBranch[] = [];
  const quizItems: QuizQuestion[] = [];
  const flashcards: FlashcardItem[] = [];

  const quizMatch = working.match(/:::quiz\s*([\s\S]*?):::/i);
  if (quizMatch) {
    const arr = parseJsonArraySafe(quizMatch[1]);
    arr.slice(0, 6).forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      const question = normalizeStudyText(obj.question);
      const rawOpts = Array.isArray(obj.options) ? obj.options : [];
      const options = rawOpts
        .map((o) => normalizeStudyText(String(o ?? '')))
        .filter(Boolean)
        .slice(0, 4);
      const correctIndex = typeof obj.correctIndex === 'number' ? Math.floor(obj.correctIndex) : -1;
      const explanation = normalizeStudyText(obj.explanation);
      if (question && options.length >= 2 && correctIndex >= 0 && correctIndex < options.length) {
        quizItems.push({
          id: `quiz-${idx}`,
          question,
          options,
          correctIndex,
          explanation,
        });
      }
    });
    working = working.replace(quizMatch[0], '');
  }

  const flashMatch = working.match(/:::flashcards\s*([\s\S]*?):::/i);
  if (flashMatch) {
    const arr = parseJsonArraySafe(flashMatch[1]);
    arr.slice(0, 10).forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      const front = normalizeStudyText(obj.front);
      const back = normalizeStudyText(obj.back);
      const hintRaw = normalizeStudyText(obj.hint);
      const hint = hintRaw || undefined;
      if (front && back) {
        flashcards.push({ id: `card-${idx}`, front, back, hint });
      }
    });
    working = working.replace(flashMatch[0], '');
  }

  const summaryMatch = working.match(/:::summary\s*([\s\S]*?):::/i);
  if (summaryMatch) {
    const candidate = summaryMatch[1].trim();
    if (candidate) summaryText = candidate;
    working = working.replace(summaryMatch[0], '');
  }

  const branchesMatch = working.match(/:::branches\s*([\s\S]*?):::/i);
  if (branchesMatch) {
    const lines = branchesMatch[1]
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean);

    for (const line of lines) {
      const sepIdx = line.indexOf('|');
      if (sepIdx > 0) {
        const label = line.slice(0, sepIdx).trim();
        const prompt = line.slice(sepIdx + 1).trim();
        if (label && prompt) {
          branches.push({ label: label.slice(0, 80), prompt: prompt.slice(0, 260) });
        }
      } else if (line.length >= 4) {
        branches.push({ label: line.slice(0, 80), prompt: line.slice(0, 260) });
      }
      if (branches.length >= 3) break;
    }
    working = working.replace(branchesMatch[0], '');
  }

  // Hide incomplete trailing :::summary / :::branches / :::quiz / :::flashcards block while still streaming
  working = working.replace(/:::(?:summary|branches|quiz|flashcards)[\s\S]*$/i, '');

  return {
    bodyMarkdown: working.trim(),
    summaryText,
    branches: branches.slice(0, 3),
    quizItems,
    flashcards,
  };
}

/**
 * Generates 3 crisp English contextual follow-up branches matching the AI's reply specialty
 * whenever the assistant didn't supply explicit `:::branches`.
 */
export function buildDefaultFollowUpBranches(
  specialty: TaskSpecialty,
  isMathCoach: boolean
): FollowUpBranch[] {
  if (isMathCoach) {
    return [
      {
        label: 'Explain the next step in detail',
        prompt: 'Explain the next step of this problem more clearly without revealing the final answer yet.',
      },
      {
        label: 'Show full solution & verify 2 ways',
        prompt: 'Show the complete step-by-step solution for this problem and verify the answer with 2 methods.',
      },
      {
        label: 'Create 2 similar practice problems',
        prompt: 'Create 2 similar practice problems (without answers yet) so I can practice on my own.',
      },
    ];
  }

  if (specialty === 'essay') {
    return [
      {
        label: 'Add stronger examples & quotes',
        prompt: 'Improve the essay above with stronger real-world examples and memorable quotes.',
      },
      {
        label: 'Summarize key points in a table',
        prompt: 'Summarize the main ideas from the introduction, body, and conclusion in a study table.',
      },
      {
        label: 'Rewrite concisely for an exam',
        prompt: 'Rewrite the essay above in a shorter, cleaner structure suitable for an exam.',
      },
    ];
  }

  if (specialty === 'security') {
    return [
      {
        label: 'Show complete hardened code patch',
        prompt: 'Provide the full hardened drop-in replacement code with inline comments explaining every security fix.',
      },
      {
        label: 'Add CSP, HSTS & rate-limit config',
        prompt: 'Give production-ready HTTP security headers (CSP, HSTS, CORS) and rate-limiting protection tailored to my stack.',
      },
      {
        label: 'Create a pre-launch security checklist',
        prompt: 'Build a concise prioritized pre-launch website protection checklist from critical to low risk.',
      },
    ];
  }

  if (specialty === 'coding') {
    return [
      {
        label: 'Explain the code line by line',
        prompt: 'Explain the code above step by step and line by line for a beginner.',
      },
      {
        label: 'Add error handling & edge cases',
        prompt: 'Improve the code above with stronger error handling and edge-case protection.',
      },
      {
        label: 'Write sample test cases',
        prompt: 'Write sample test cases to verify that this code works properly.',
      },
    ];
  }

  if (specialty === 'quiz') {
    return [
      {
        label: 'Make 3 harder quiz questions',
        prompt: 'Create 3 harder multiple-choice questions on this same topic with interactive quiz cards.',
      },
      {
        label: 'Generate 5 flashcards to review',
        prompt: 'Turn this topic into 5 interactive flashcards for quick review.',
      },
      {
        label: 'Summarize the key concepts',
        prompt: 'Give me a concise study summary covering every key concept from this quiz.',
      },
    ];
  }

  if (specialty === 'translate') {
    return [
      {
        label: 'Show slower pronunciation breakdown',
        prompt: 'Break down the pronunciation syllable by syllable with clear phonetic stress marks.',
      },
      {
        label: 'Give 3 everyday example sentences',
        prompt: 'Give 3 natural everyday example sentences with translations and pronunciation.',
      },
      {
        label: 'Translate in a more formal tone',
        prompt: 'Translate the phrase above in a polite, formal style suitable for work or school.',
      },
    ];
  }

  if (specialty === 'data') {
    return [
      {
        label: 'Write Excel & Google Sheets formulas',
        prompt: 'Provide ready-to-paste Excel and Google Sheets formulas for the analysis above.',
      },
      {
        label: 'Highlight top insights & anomalies',
        prompt: 'Highlight the top 3 insights, trends, and any unusual values or missing data.',
      },
      {
        label: 'Suggest the best charts to visualize it',
        prompt: 'Recommend the clearest chart types to visualize this dataset and explain why.',
      },
    ];
  }

  if (specialty === 'diagram') {
    return [
      {
        label: 'Walk me through the next step',
        prompt: 'Guide me through the next solving step from the diagram above without giving away the final number yet.',
      },
      {
        label: 'Show the full step-by-step solution',
        prompt: 'Please show the complete step-by-step solution based on the diagram above and verify the answer.',
      },
      {
        label: 'Draw a similar practice problem',
        prompt: 'Draw another clear geometry practice diagram with slightly different numbers and give me the starting formula.',
      },
    ];
  }

  if (specialty === 'study' || specialty === 'research') {
    return [
      {
        label: 'Explain with real-world examples',
        prompt: 'Explain the key points above in more detail with clear real-world examples.',
      },
      {
        label: 'Summarize into quick study bullets',
        prompt: 'Summarize the content above into short, easy-to-review bullet points.',
      },
      {
        label: 'Quiz me with 3 practice questions',
        prompt: 'Create 3 short practice questions about this topic so I can test my understanding.',
      },
    ];
  }

  return [
    {
      label: 'Explain in more detail',
      prompt: 'Please explain the answer above in more detail with easy-to-follow examples.',
    },
    {
      label: 'Summarize clearly & concisely',
      prompt: 'Please summarize the answer above into a short, clear takeaway.',
    },
    {
      label: 'What should I explore next?',
      prompt: 'What else should I learn or know next about this topic?',
    },
  ];
}
