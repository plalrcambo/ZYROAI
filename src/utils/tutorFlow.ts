import type { TaskSpecialty } from './chatMemory';

export interface FollowUpBranch {
  label: string;
  prompt: string;
}

export interface ParsedTutorBlocks {
  bodyMarkdown: string;
  summaryText: string | null;
  branches: FollowUpBranch[];
}

const EXPLICIT_ANSWER_REVEAL_REGEX =
  /(មើលចម្លើយពេញលេញ|បង្ហាញចម្លើយពេញ|ដោះស្រាយពេញលេញ|សូមប្រាប់ចម្លើយពេញ|ឆ្លើយពេញ|ផ្ទៀងផ្ទាត់ចម្លើយ|បង្ហាញចម្លើយចុងក្រោយ|full\s+solution|complete\s+solution|show\s+(?:the\s+)?(?:final\s+)?answer|reveal\s+(?:the\s+)?answer|check\s+my\s+answer|step\s+by\s+step\s+answer)/i;

const MATH_HOMEWORK_REGEX =
  /(ដោះស្រាយ|លំហាត់|គណនា|រកតម្លៃ|រក\s*[xyzab]|សមីការ|វិសមីការ|អាំងតេក្រាល|ដេរីវេ|លីមីត|លោការីត|អ៊ិចស្ប៉ូណង់ស្យែល|ត្រីកោណមាត្រ|វ៉ិចទ័រ|ប្រូបាប|ស្ថិតិ|ធរណីមាត្រ|រូបវិទ្យា|គីមីវិទ្យា|គណិត|solve|calculate|find\s+[xyz]|equation|integral|derivative|limit|quadratic|matrix|probability|physics\s+problem|chemistry\s+problem|math\s+problem|[0-9a-z]\s*[\+\-\*\/\^=]\s*[0-9a-z]|[∫∑√πθΔ])/i;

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

/**
 * Safely cleans LaTeX strings where Khmer script accidentally slipped inside `$...$` or `$$...$$`,
 * which otherwise causes KaTeX glyph overlap and broken bounding boxes.
 */
export function sanitizeMathKhmerOverlap(markdown: string): string {
  if (!markdown) return '';
  // Replace \text{...Khmer...} inside math delimiters by pulling text cleanly outside math
  // and removing empty leftover parentheses or dangling spacing commands.
  return markdown.replace(/\$\$([\s\S]*?)\$\$|\$([^$\n]+?)\$/g, (full, blockMath, inlineMath) => {
    const inner: string = blockMath ?? inlineMath ?? '';
    if (!/[\u1780-\u17FF]/.test(inner)) return full;
    const isBlock = blockMath !== undefined;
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
    if (isBlock) {
      return `$$\n${cleanedInner}\n$$${label ? `\n\n**${label}**` : ''}`;
    }
    return `$${cleanedInner}$${label ? ` ${label}` : ''}`;
  });
}

/**
 * Extracts optional structured `:::summary ... :::` and `:::branches ... :::` blocks
 * emitted by the AI and hides incomplete markers while streaming.
 */
export function parseTutorBlocks(rawMarkdown: string): ParsedTutorBlocks {
  if (!rawMarkdown) {
    return { bodyMarkdown: '', summaryText: null, branches: [] };
  }

  let working = rawMarkdown;
  let summaryText: string | null = null;
  const branches: FollowUpBranch[] = [];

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

  // Hide incomplete trailing :::summary / :::branches block while still streaming
  working = working.replace(/:::(?:summary|branches)[\s\S]*$/i, '');

  return {
    bodyMarkdown: working.trim(),
    summaryText,
    branches: branches.slice(0, 3),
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
