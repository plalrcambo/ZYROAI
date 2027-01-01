import type {
  AssistantMode,
  ChatConversation,
  LessonImage,
  RememberedQuestion,
  ResearchMode,
} from '../types';

export type TaskSpecialty =
  | 'security'
  | 'diagram'
  | 'image_gen'
  | 'essay'
  | 'coding'
  | 'quiz'
  | 'translate'
  | 'data'
  | 'study'
  | 'research'
  | 'casual';

const MAX_REMEMBERED_QUESTIONS = 100;

const SEARCH_INTENT_REGEX =
  /(https?:\/\/|ស្វែងរក|ស្រាវជ្រាវ|ព័ត៌មានថ្មី|ព័ត៌មានផ្ទាល់|ថ្ងៃនេះ|ឆ្នាំ\s*202\d|ចុងក្រោយ|តម្លៃ|អាកាសធាតុ|ពិន្ទុ|ប្រភព|ឯកសារយោង|ឯកសារពិត|ប្រវត្តិសាស្ត្រ|ប្រវត្តិ|ជីវប្រវត្តិ|វិទ្យាសាស្ត្រ|រកវេបសាយ|វេបសាយ|គេហទំព័រ|top\s*-?\s*up|search|research|latest|news|today|current|weather|price|stock|who won|who is|score|wikipedia|history|fact\s*check|verify)/i;

const DIAGRAM_INTENT_REGEX =
  /(គូស\s*រូប|គូស\s*ផែនទី|ផែនទី(?:\s*(?:គំនិត|បង្ហាញផ្លូវ|តំបន់|ទីតាំង|សាលា|កម្ពុជា|ប្រព័ន្ធ|វេបសាយ))?|គូស\s*(?:ត្រីកោណ|ចតុកោណ|ការេ|ការ៉េ|រង្វង់|ពហុកោណ|ប្រលេឡូក្រាម|ចតុកោណកែង|ចតុកោណព្នាយ|រូបធរណីមាត្រ|ក្រាហ្វ|ដ្យាក្រាម|បន្ទាត់|មុំ|ស៊ីឡាំង|កោណ|គូប|ពីរ៉ាមីត|ស្វ៊ែរ|វ៉ិចទ័រ|ប្រព័ន្ធអ័ក្ស|សៀគ្វី|កម្លាំង|រលក|ប៉ោល|កញ្ចក់|ពីតាករ)|គូរ\s*(?:ផែនទី|ត្រីកោណ|ចតុកោណ|ការេ|ការ៉េ|រង្វង់|ក្រាហ្វ|ដ្យាក្រាម|រូបធរណីមាត្រ|សៀគ្វី|កម្លាំង|រលក)|មិនចេះគូស|អត់ចេះគូស|ជួយគូស|pythagorean\s+theorem|(?:draw|sketch|create|make|design)\s+(?:a|an|the|me\s+a)?\s*(?:clear\s+|simple\s+|detailed\s+)?(?:map|road\s*map|mind\s*map|site\s*map|campus\s+map|floor\s+plan|network\s+diagram|architecture\s+diagram|system\s+diagram|sequence\s+diagram|block\s+diagram|flowchart|flow\s+chart)|draw\s+(?:a|an|the|me\s+a)?\s*(?:right\s+|isosceles\s+|equilateral\s+|scalene\s+|obtuse\s+|acute\s+)?(?:triangle|circle|square|rectangle|parallelogram|trapezoid|rhombus|pentagon|hexagon|octagon|polygon|cube|cylinder|cone|sphere|pyramid|prism|angle|graph|plot|parabola|coordinate|vector|number\s+line|venn\s+diagram|diagram|geometry|geometric\s+figure|figure|flowchart|free[\s-]*body\s+diagram|force\s+diagram|electric\s+circuit|circuit|wave|sine\s+wave|pendulum|inclined\s+plane|lens|ray\s+diagram|physics\s+diagram|scientific\s+illustration)|sketch\s+(?:a|an|the)?\s*(?:triangle|circle|square|rectangle|graph|diagram|figure|shape|geometry|circuit|force|wave|map)|create\s+(?:a|an)?\s*(?:right\s+triangle|pythagorean|geometry\s+diagram|physics\s+diagram|circuit\s+diagram|force\s+diagram|scientific\s+illustration|educational\s+diagram))/i;

const DOCUMENT_TASK_REGEX =
  /(បង្កើត\s*ឯកសារ|កែ\s*(?:សម្រួល\s*)?ឯកសារ|សរសេរ\s*ឯកសារ|រៀបចំ\s*ឯកសារ|ពិនិត្យ\s*ឯកសារ|ស្វែងយល់\s*ឯកសារ|បម្លែង\s*ឯកសារ|របាយការណ៍|កិច្ចសន្យា|សំណើរ?គម្រោង|លិខិតផ្លូវការ|ប្រវត្តិរូប|គម្រោងមេរៀន|ឯកសារ\s*(?:pdf|word|doc|markdown|txt)|create\s+(?:a|an|this)?\s*(?:document|report|proposal|contract|policy|spec|specification|guide|manual|lesson\s+plan|sop|resume|cv|whitepaper|handbook|readme)|edit\s+(?:this|the|my)?\s*(?:document|doc|file|pdf|report|draft|markdown)|rewrite\s+(?:this|the|my)?\s*(?:document|doc|file|pdf|report)|export\s+(?:as|to)?\s*(?:pdf|doc|word|markdown|html|txt))/i;

const LOGO_INTENT_REGEX =
  /(?:\blogo\b|ឡូហ្គោ|ឡូហ្គូ|ស្លាកសញ្ញា|និមិត្តសញ្ញា(?:ក្រុមហ៊ុន|ហាង|ម៉ាក)?|brand\s*mark|monogram|company\s+emblem|business\s+emblem|app\s+icon|brand\s+icon|trademark)/i;

const IMAGE_GEN_INTENT_REGEX =
  /(បង្កើត\s*(?:រូប(?:ភាព)?|logo|ឡូហ្គោ|ឡូហ្គូ|poster|ផូស្ទ័រ|avatar|រូបតុក្កតា|ស្លាកសញ្ញា|និមិត្តសញ្ញា)|គូរ\s*រូប(?:ភាព)?|ច្នៃ\s*(?:រូប(?:ភាព)?|logo|ឡូហ្គោ|ឡូហ្គូ)|រចនា\s*(?:រូប(?:ភាព)?|logo|ឡូហ្គោ|ឡូហ្គូ|ស្លាកសញ្ញា)|ធ្វើ\s*(?:រូប(?:ភាព)?|logo|ឡូហ្គោ|ឡូហ្គូ)|(?:ចេញ|ជា|ទម្រង់|បង្ហាញជា)\s*រូប(?:ភាព)?|generate\s+(?:an?\s+)?(?:image|picture|photo|art|illustration|poster|logo|emblem|icon)|create\s+(?:an?\s+)?(?:image|picture|art|illustration|poster|logo|emblem|icon)|design\s+(?:a|an|me\s+a)?\s*(?:logo|emblem|brand\s*mark|icon|poster)|draw\s+(?:a|an|me|the)|as\s+an?\s+(?:image|picture|png|jpg)|ai\s+art)/i;

const QUIZ_INTENT_REGEX =
  /(កម្រងសំណួរ|សំណួរអនុវត្ត|សំណួរពហុជ្រើសរើស|កាតរំលឹក|បង្កើត\s*លំហាត់|បង្កើត\s*សំណួរ|quiz|flashcards?|multiple[\s-]*choice|mcq|practice\s+test|mock\s+exam)/i;

const TRANSLATE_INTENT_REGEX =
  /(បកប្រែ|សូរសព្ទ|របៀបអាន|ប្រែភាសា|translate|translation|pronunciation|pronounce|phonetic|ipa\b)/i;

const DATA_INTENT_REGEX =
  /(វិភាគ\s*ទិន្នន័យ|រូបមន្ត\s*excel|តារាង\s*excel|google\s*sheets?|spreadsheet|\.csv\b|\.tsv\b|pivot\s+table|vlookup|xlookup|sumifs|countifs|analyze\s+(?:this\s+)?(?:csv|data|table|spreadsheet))/i;

const ESSAY_INTENT_REGEX =
  /(តែង\s*សេចក្តី|តែង\s*សេចក្ដី|សរសេរ\s*អត្ថបទ|តែង\s*រឿង|និទាន\s*រឿង|តែង\s*កំណាព្យ|សុន្ទរកថា|សំបុត្រ|អ៊ីមែល|របាយការណ៍|កែវេយ្យាករណ៍|អត្ថបទ\s*វិភាគ|សរសេរ\s*សំណេរ|write\s+an?\s+essay|essay|proofread|rewrite|grammar|professional\s+email|write\s+a\s+report|write\s+a\s+story|poem|speech|composition)/i;

const SECURITY_INTENT_REGEX =
  /(ការពារ\s*(?:វេបសាយ|គេហទំព័រ|ប្រព័ន្ធ|កូដ|ទិន្នន័យ|សុវត្ថិភាព)|សុវត្ថិភាព\s*(?:វេបសាយ|គេហទំព័រ|ប្រព័ន្ធ|កូដ|សាយប័រ)|ចន្លោះប្រហោង|បិទចន្លោះប្រហោង|ឆែក\s*សុវត្ថិភាព|ពង្រឹង\s*សុវត្ថិភាព|ការពារ\s*ពី\s*(?:hack|cyber|ddos|xss|sql)|cyber\s*security|cybersecurity|web\s+security|owasp|vulnerabilit|security\s+(?:audit|review|check|hardening|headers?)|harden(?:ing)?|sql\s+injection|sqli|\bxss\b|\bcsrf\b|\bssrf\b|\bclickjacking\b|\bcsp\b|content-security-policy|\bhsts\b|rate\s+limit(?:ing)?|brute\s*force|ddos\s+protect|sanitize\s+input|cors\s+policy|public-apis|anti-?malware|password\s+hash|bcrypt|argon2|scrypt|jwt\s+security|auth(?:entication)?\s+hardening|secret\s+leak)/i;

const CODING_INTENT_REGEX =
  /(សរសេរ\s*កូដ|កែ\s*កូដ|បង្កើត\s*កម្មវិធី|បង្កើត\s*app|បង្កើត\s*វេបសាយ|បង្កើត\s*គេហទំព័រ|ធ្វើ\s*វេបសាយ|python|javascript|typescript|react|html|css|sql|java|c\+\+|php|node\.?js|algorithm|debug|refactor|function|api|script|code|bug\b|error\b)/i;

const WEBSITE_BUILD_INTENT_REGEX =
  /(បង្កើត\s*(?:វេបសាយ|គេហទំព័រ|ហាង\s*អនឡាញ|landing\s*page|portfolio|dashboard)|ធ្វើ\s*(?:វេបសាយ|គេហទំព័រ|landing\s*page|web\s*app)|សរសេរ\s*(?:វេបសាយ|គេហទំព័រ|html)|រចនា\s*(?:វេបសាយ|គេហទំព័រ)|(?:build|create|make|design|code|generate)\s+(?:a|an|me\s+a|my|the)?\s*(?:modern\s+|real\s+|complete\s+|full\s+|beautiful\s+|responsive\s+|interactive\s+)?(?:website|web\s*site|web\s*app|webapp|landing\s*page|portfolio(?:\s+site)?|e-?commerce(?:\s+(?:site|store|website))?|online\s+store|dashboard|homepage|home\s+page|restaurant\s+site|coffee\s+shop\s+site|business\s+site|html\s+page))/i;

const STUDY_INTENT_REGEX =
  /(មេរៀន|ដោះស្រាយ\s*លំហាត់|លំហាត់|ពន្យល់\s*មេរៀន|ពន្យល់|សិក្សា|រៀន|រូបមន្ត|អាំងតេក្រាល|ដេរីវេ|សមីការ|គណិត|រូបវិទ្យា|គីមី|ជីវវិទ្យា|រស្មីសំយោគ|អក្សរសាស្ត្រ|lesson|homework|solve|explain|formula|math|physics|chemistry|biology|study)/i;

const SIMPLE_GREETING_REGEX =
  /^(?:សួរ?ស្តី|សួស្ដី|ជម្រាបសួរ|ជំរាបសួរ|អរុណសួស្តី|ទិវាសួស្តី|សាយ័ន្តសួស្តី|រាត្រីសួស្តី|ហេឡូ|ហាយ|អរគុណ(?:\s*ច្រើន)?|សុំទោស|លាហើយ|សុខសប្បាយជាទេ|hi|hello|hey|yo|sup|heya|good\s+(?:morning|afternoon|evening|night)|how\s+are\s+you(?:\s+doing)?|what'?s\s+up|thanks?|thank\s+you(?:\s+so\s+much)?|bye|goodbye|ok(?:ay)?|nice|great|awesome|cool|bonjour|salut|hola|こんにちは|おはよう|こんばんは|ありがとう|안녕하세요|你好|谢谢|สวัสดี|ขอบคุณ|xin\s+chào|cảm\s+ơn)(?:\s*(?:បង|អូន|លោកគ្រូ|អ្នកគ្រូ|មិត្ត)|\s+(?:ai|zyroai|bro|sis|friend|there))?[\s!?.,។៖~]*$/i;

const CASUAL_INTENT_REGEX =
  /^(សួរ?ស្តី|សួស្ដី|ជម្រាបសួរ|ជំរាបសួរ|អរុណសួស្តី|រាត្រីសួស្តី|ហេឡូ|ហាយ|អរគុណ|ល្អណាស់|លេងសើច|និយាយលេង|រឿងកំប្លែង|កំប្លែង|hello|hi|hey|yo|thanks|thank you|joke|tell me a joke|bonjour|hola|こんにちは|안녕하세요|你好|สวัสดี|xin chào)/i;

const COMPLEX_CODE_REGEX =
  /(debug|refactor|architect|architecture|optimi[sz]e|concurrency|async|race\s+condition|security|database|sql|schema|unit\s+test|algorithm|big[\s-]?o|complexity|full[\s-]?stack|api|auth|កែ\s*កូដ|វិភាគ\s*កូដ)/i;

const DEEP_INTENT_REGEX =
  /(ស្រាវជ្រាវ|វិភាគ|លម្អិត|ស៊ីជម្រៅ|ផ្ទៀងផ្ទាត់|ប្រៀបធៀប|ផែនការ|យុទ្ធសាស្ត្រ|សរសេរកូដ|កូដ|តែងសេចក្តី|តែងសេចក្ដី|អាំងតេក្រាល|ដេរីវេ|រូបមន្ត|រូបវិទ្យា|គីមី|ជីវវិទ្យា|សេដ្ឋកិច្ច|architecture|algorithm|debug|refactor|essay|proof|analyze|compare|research|deep|spreadsheet|csv|excel)/i;

const IMAGE_INTENT_REGEX =
  /(រូបភាពពិត|ដាក់រូប(?:ភាព)?ពិត|បង្ហាញរូប(?:ភាព)?|រូបភាព|ដាក់រូប|មានរូប|រូបមើល|រូបគំរូ|ដ្យាក្រាម|photo|picture|image|diagram|visual)/i;

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type ChatModelTier = 'fast' | 'smart';

export const LONG_PROMPT_CHAR_THRESHOLD = 1000;

/**
 * Returns true only for standalone greetings, thanks, or short pleasantries
 * with no extra question/task attached, so the server can respond instantaneously.
 */
export function isSimpleGreeting(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean || clean.length > 48) return false;
  return SIMPLE_GREETING_REGEX.test(clean);
}

/**
 * Dual-brain free-tier model router:
 * - 'fast' (gemini-3.5-flash-lite): standalone greetings & short casual small-talk
 * - 'smart' (gemini-helium): coding, security, math, diagrams, data, quizzes,
 *   research, writing, attachments, deep mode, and longer analytical prompts
 */
export function resolveChatModelTier(opts: {
  text: string;
  mode: ResearchMode;
  specialty: TaskSpecialty;
  hasAttachment?: boolean;
  mathCoachMode?: boolean;
  revealFullAnswer?: boolean;
}): ChatModelTier {
  const clean = (opts.text ?? '').trim();
  if (isSimpleGreeting(clean) && !opts.hasAttachment) return 'fast';
  if (
    opts.hasAttachment ||
    opts.mode === 'deep' ||
    opts.mathCoachMode ||
    opts.revealFullAnswer ||
    opts.specialty === 'coding' ||
    opts.specialty === 'security' ||
    opts.specialty === 'diagram' ||
    opts.specialty === 'data' ||
    opts.specialty === 'study' ||
    opts.specialty === 'research' ||
    opts.specialty === 'quiz' ||
    opts.specialty === 'essay' ||
    clean.length >= 180
  ) {
    return 'smart';
  }
  if (opts.specialty === 'casual' && opts.mode === 'fast') {
    return 'fast';
  }
  return 'smart';
}

/**
 * Chooses the optimal thinking_level balancing instant speed on greetings with
 * flagship accuracy on coding, security auditing, math, and deep reasoning:
 * - 'minimal' for greetings and short casual chat
 * - 'low' for quick general answers and short writing/translations
 * - 'medium' for standard coding, diagrams, data, quizzes, and moderate prompts
 * - 'high' for complex/debugging code, security audits, deep math, and deep mode
 */
export function resolveThinkingLevel(opts: {
  text: string;
  mode: ResearchMode;
  specialty: TaskSpecialty;
  mathCoachMode?: boolean;
  revealFullAnswer?: boolean;
  needsPhoneticPrecision?: boolean;
  hasAttachment?: boolean;
}): ThinkingLevel {
  const clean = (opts.text ?? '').trim();
  const len = clean.length;

  if (isSimpleGreeting(clean) && !opts.hasAttachment) return 'minimal';

  if (opts.specialty === 'security') {
    return len >= LONG_PROMPT_CHAR_THRESHOLD || (opts.mode === 'deep' && opts.hasAttachment)
      ? 'high'
      : 'medium';
  }

  if (opts.specialty === 'coding') {
    if (
      len >= LONG_PROMPT_CHAR_THRESHOLD ||
      (opts.mode === 'deep' && (COMPLEX_CODE_REGEX.test(clean) || WEBSITE_BUILD_INTENT_REGEX.test(clean)))
    ) {
      return 'high';
    }
    return opts.mode === 'deep' || WEBSITE_BUILD_INTENT_REGEX.test(clean) || len >= 240 || opts.hasAttachment
      ? 'medium'
      : 'low';
  }

  if (
    len >= LONG_PROMPT_CHAR_THRESHOLD ||
    opts.mathCoachMode ||
    opts.revealFullAnswer
  ) {
    return opts.mode === 'deep' && len >= LONG_PROMPT_CHAR_THRESHOLD ? 'high' : 'medium';
  }

  if (opts.specialty === 'casual' && opts.mode === 'fast' && !opts.hasAttachment) {
    return 'minimal';
  }

  if (opts.specialty === 'translate') {
    return opts.needsPhoneticPrecision || len >= 280 ? 'medium' : 'low';
  }

  if (opts.specialty === 'diagram') {
    return 'medium';
  }

  if (opts.mode === 'deep') {
    return 'medium';
  }

  if (
    opts.specialty === 'essay' ||
    opts.specialty === 'quiz' ||
    opts.specialty === 'data' ||
    opts.specialty === 'study' ||
    len >= 280
  ) {
    return 'low';
  }

  return 'low';
}

/**
 * Classifies the user's request so the AI applies the right specialty skill
 * and NEVER glues random unrelated Wikipedia sources onto creative/casual/coding replies.
 */
export function classifyTaskSpecialty(
  text: string,
  _useCanvas: boolean = false,
  selectedMode?: AssistantMode
): TaskSpecialty {
  if (selectedMode === 'security') return 'security';
  if (selectedMode === 'code') return 'coding';
  if (selectedMode === 'writing') return 'essay';
  if (selectedMode === 'quiz') return 'quiz';
  if (selectedMode === 'translate') return 'translate';
  if (selectedMode === 'data') return 'data';

  const clean = (text ?? '').trim();
  if (!clean) return 'casual';
  if (isSimpleGreeting(clean)) return 'casual';
  if (DIAGRAM_INTENT_REGEX.test(clean) && !LOGO_INTENT_REGEX.test(clean)) return 'diagram';
  if (IMAGE_GEN_INTENT_REGEX.test(clean) || LOGO_INTENT_REGEX.test(clean)) return 'image_gen';
  if (SECURITY_INTENT_REGEX.test(clean)) return 'security';
  if (QUIZ_INTENT_REGEX.test(clean)) return 'quiz';
  if (DATA_INTENT_REGEX.test(clean)) return 'data';
  if (TRANSLATE_INTENT_REGEX.test(clean)) return 'translate';
  if (ESSAY_INTENT_REGEX.test(clean)) return 'essay';
  if (CODING_INTENT_REGEX.test(clean) && !SEARCH_INTENT_REGEX.test(clean)) return 'coding';
  if (SEARCH_INTENT_REGEX.test(clean)) return 'research';
  if (STUDY_INTENT_REGEX.test(clean)) return 'study';
  if (CASUAL_INTENT_REGEX.test(clean) || clean.length < 18) return 'casual';
  return 'casual';
}

/**
 * Detects requests to draw a clean geometry figure, math shape, graph, map, or paper diagram.
 */
export function shouldDrawPaperDiagram(text: string, _useCanvas: boolean = false): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (LOGO_INTENT_REGEX.test(clean)) return false;
  return DIAGRAM_INTENT_REGEX.test(clean);
}

/**
 * Detects requests to create, inspect, rewrite, or export structured documents
 * (reports, proposals, contracts, resumes, lesson plans, SOPs, PDF/Word drafts).
 */
export function isDocumentTaskPrompt(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return DOCUMENT_TASK_REGEX.test(clean);
}

/**
 * Detects requests to design or build a complete real website, landing page, portfolio, store, or web app.
 */
export function isWebsiteBuildPrompt(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return WEBSITE_BUILD_INTENT_REGEX.test(clean);
}

/**
 * Detects brand logo / emblem / icon design requests so they route to the crisp vector
 * Brand Studio engine instead of random diffusion imagery.
 */
export function isLogoDesignPrompt(text: string): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return LOGO_INTENT_REGEX.test(clean);
}

/**
 * Decides whether to generate a brand-new bespoke free AI image/logo right inside chat.
 * Paper geometry diagrams are handled separately by shouldDrawPaperDiagram.
 */
export function shouldGenerateFreeImage(text: string, _useCanvas: boolean = false): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (DIAGRAM_INTENT_REGEX.test(clean) && !LOGO_INTENT_REGEX.test(clean)) return false;
  return IMAGE_GEN_INTENT_REGEX.test(clean) || LOGO_INTENT_REGEX.test(clean);
}

/**
 * Decides whether to attach Google Search grounding.
 * Keeps casual chat / greetings / jokes / essays / coding / quiz / translate / data / diagrams / image gen clean and fast.
 */
export function shouldEnableWebSearch(text: string, mode: ResearchMode): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  const specialty = classifyTaskSpecialty(clean, false);
  if (
    specialty === 'security' ||
    specialty === 'diagram' ||
    specialty === 'image_gen' ||
    specialty === 'essay' ||
    specialty === 'coding' ||
    specialty === 'quiz' ||
    specialty === 'translate' ||
    specialty === 'data' ||
    specialty === 'casual'
  ) {
    return false;
  }
  if (SEARCH_INTENT_REGEX.test(clean)) return true;
  return mode === 'deep' && specialty === 'research';
}

/**
 * Routes the unified mode selector ('auto' | 'fast' | 'deep' | 'security' | 'code' | 'writing' | 'quiz' | 'translate' | 'data')
 * into the effective execution mode ('fast' | 'deep') and resolved specialty.
 */
export function resolveEffectiveRequestMode(
  selectedMode: AssistantMode,
  text: string
): { mode: ResearchMode; useCanvas: boolean; specialty: TaskSpecialty } {
  const clean = (text ?? '').trim();
  if (selectedMode === 'security') {
    return { mode: 'deep', useCanvas: false, specialty: 'security' };
  }
  if (selectedMode === 'code') {
    return { mode: 'deep', useCanvas: false, specialty: 'coding' };
  }
  if (selectedMode === 'writing') {
    return { mode: 'deep', useCanvas: false, specialty: 'essay' };
  }
  if (selectedMode === 'quiz') {
    return { mode: 'deep', useCanvas: false, specialty: 'quiz' };
  }
  if (selectedMode === 'translate') {
    return { mode: 'fast', useCanvas: false, specialty: 'translate' };
  }
  if (selectedMode === 'data') {
    return { mode: 'deep', useCanvas: false, specialty: 'data' };
  }
  if (selectedMode === 'deep') {
    return { mode: 'deep', useCanvas: false, specialty: classifyTaskSpecialty(clean, false) };
  }
  if (selectedMode === 'fast') {
    return { mode: 'fast', useCanvas: false, specialty: classifyTaskSpecialty(clean, false) };
  }
  // 'auto': adapt smartly to the user's request while keeping greetings & simple prompts ultra-fast
  if (isSimpleGreeting(clean)) {
    return { mode: 'fast', useCanvas: false, specialty: 'casual' };
  }
  const detected = classifyTaskSpecialty(clean, false);
  if (
    detected === 'security' ||
    detected === 'coding' ||
    detected === 'essay' ||
    detected === 'quiz' ||
    detected === 'data' ||
    DEEP_INTENT_REGEX.test(clean) ||
    clean.length >= LONG_PROMPT_CHAR_THRESHOLD
  ) {
    return { mode: 'deep', useCanvas: false, specialty: detected };
  }
  return { mode: 'fast', useCanvas: false, specialty: detected };
}

/**
 * Detects when the user asks to explain a factual lesson or topic with real reference photos/diagrams.
 * Skips when the user wants a newly AI-generated image instead.
 */
export function shouldFetchLessonImages(text: string, useCanvas: boolean = false): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (
    DIAGRAM_INTENT_REGEX.test(clean) ||
    LOGO_INTENT_REGEX.test(clean) ||
    IMAGE_GEN_INTENT_REGEX.test(clean)
  ) {
    return false;
  }
  return IMAGE_INTENT_REGEX.test(clean);
}

/**
 * Detects when live public encyclopedia / factual reference lookup should enrich the reply.
 * Strictly skips casual chat, jokes, stories, essays, coding, quiz, translate, data, and image generation.
 */
export function shouldFetchPublicResearch(
  text: string,
  _mode: ResearchMode,
  useCanvas: boolean = false
): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  const specialty = classifyTaskSpecialty(clean, false);
  if (specialty === 'research') return true;
  if (specialty === 'study') {
    return /(រស្មីសំយោគ|ប្រព័ន្ធព្រះអាទិត្យ|ប្រវត្តិ|វិទ្យាសាស្ត្រ|ភូមិវិទ្យា|អង្គរ|ប្រទេស|photosynthesis|solar system|angkor|planet|cell|dna|history|geography)/i.test(
      clean
    );
  }
  return false;
}

/**
 * Filters external HTTPS images AND safe base64 data-URI generated images, deduplicating them.
 */
export function filterSafeImageResults(items: LessonImage[], limit: number = 3): LessonImage[] {
  const out: LessonImage[] = [];
  const seen = new Set<string>();
  const isAllowedImageSrc = (src: string) =>
    /^https:\/\//i.test(src) ||
    /^data:image\/(jpeg|jpg|png|webp|svg\+xml);base64,/i.test(src);

  for (const item of items ?? []) {
    if (!item || typeof item.url !== 'string' || typeof item.thumbUrl !== 'string') continue;
    if (!isAllowedImageSrc(item.url) || !isAllowedImageSrc(item.thumbUrl)) continue;
    const key = item.thumbUrl.trim().slice(0, 128);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      url: item.url.trim(),
      thumbUrl: item.thumbUrl.trim(),
      title: (item.title ?? '').trim() || 'រូបភាពយោង',
      sourceUrl:
        typeof item.sourceUrl === 'string' && /^https:\/\//i.test(item.sourceUrl)
          ? item.sourceUrl.trim()
          : undefined,
      credit: item.credit?.trim() || undefined,
      isGenerated: item.isGenerated === true ? true : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Collects every non-empty user question across all conversations, newest first,
 * deduplicated case-insensitively so the AI can reliably recall what the user asked.
 */
export function extractRememberedQuestions(
  conversations: ChatConversation[],
  limit: number = MAX_REMEMBERED_QUESTIONS
): RememberedQuestion[] {
  const items: RememberedQuestion[] = [];
  const seen = new Set<string>();

  const sorted = [...conversations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  for (const conv of sorted) {
    for (let i = conv.messages.length - 1; i >= 0; i -= 1) {
      const msg = conv.messages[i];
      if (msg.role !== 'user') continue;
      const clean = msg.content.replace(/\s+/g, ' ').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: msg.id,
        conversationId: conv.id,
        question: clean,
        askedAt: msg.createdAt,
      });
      if (items.length >= limit) {
        return items;
      }
    }
  }

  return items;
}

/**
 * Formats remembered user questions concisely for injection into system_instruction.
 */
export function buildMemoryPromptContext(
  rememberedQuestions: Array<{ question: string }>,
  maxItems: number = 25
): string {
  const cleaned = rememberedQuestions
    .map((item) => (item?.question ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, maxItems);

  if (cleaned.length === 0) return '';

  const lines = cleaned.map((q, idx) => `${idx + 1}. ${q.slice(0, 180)}`);
  return `\n\nការចងចាំសំណួរដែលអ្នកប្រើប្រាស់ធ្លាប់បានសួរ (រាប់ពីថ្មីទៅចាស់)៖\n${lines.join('\n')}\nសូមប្រើព័ត៌មាននេះដើម្បីចងចាំបរិបទ និងឆ្លើយតបបានត្រឹមត្រូវនៅពេលអ្នកប្រើប្រាស់សួររំលឹកអំពីសំណួរចាស់ៗ ឬចំណង់ចំណូលចិត្តរបស់ពួកគេ។`;
}
