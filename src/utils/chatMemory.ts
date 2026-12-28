import type {
  AssistantMode,
  ChatConversation,
  LessonImage,
  RememberedQuestion,
  ResearchMode,
} from '../types';

export type TaskSpecialty =
  | 'canvas'
  | 'image_gen'
  | 'essay'
  | 'coding'
  | 'study'
  | 'research'
  | 'casual';

const MAX_REMEMBERED_QUESTIONS = 100;

const SEARCH_INTENT_REGEX =
  /(https?:\/\/|ស្វែងរក|ស្រាវជ្រាវ|ព័ត៌មានថ្មី|ព័ត៌មានផ្ទាល់|ថ្ងៃនេះ|ឆ្នាំ\s*202\d|ចុងក្រោយ|តម្លៃ|អាកាសធាតុ|ពិន្ទុ|ប្រភព|ឯកសារយោង|ឯកសារពិត|ប្រវត្តិសាស្ត្រ|ប្រវត្តិ|ជីវប្រវត្តិ|វិទ្យាសាស្ត្រ|រកវេបសាយ|វេបសាយ|គេហទំព័រ|top\s*-?\s*up|search|research|latest|news|today|current|weather|price|stock|who won|who is|score|wikipedia|history|fact\s*check|verify)/i;

const CANVAS_INTENT_REGEX =
  /(បង្កើត\s*វេបសាយ|បង្កើត\s*គេហទំព័រ|ធ្វើ\s*វេបសាយ|ធ្វើ\s*គេហទំព័រ|សរសេរ\s*វេបសាយ|រចនា\s*វេបសាយ|landing\s*page|build\s+a?\s*website|create\s+a?\s*website|web\s*app|portfolio\s+site)/i;

const IMAGE_GEN_INTENT_REGEX =
  /(បង្កើត\s*រូប(?:ភាព)?|គូរ\s*រូប(?:ភាព)?|ច្នៃ\s*រូប(?:ភាព)?|រចនា\s*រូប(?:ភាព)?|ធ្វើ\s*រូប(?:ភាព)?|បង្កើត\s*(?:logo|ឡូហ្គោ|poster|ផូស្ទ័រ|avatar|រូបតុក្កតា)|generate\s+(?:an?\s+)?(?:image|picture|photo|art|illustration|poster|logo)|create\s+(?:an?\s+)?(?:image|picture|art|illustration|poster|logo)|draw\s+(?:a|an|me|the)|ai\s+art)/i;

const ESSAY_INTENT_REGEX =
  /(តែង\s*សេចក្តី|តែង\s*សេចក្ដី|សរសេរ\s*អត្ថបទ|តែង\s*រឿង|និទាន\s*រឿង|តែង\s*កំណាព្យ|សុន្ទរកថា|សំបុត្រ|អត្ថបទ\s*វិភាគ|សរសេរ\s*សំណេរ|write\s+an?\s+essay|essay|write\s+a\s+story|poem|speech|composition)/i;

const CODING_INTENT_REGEX =
  /(សរសេរ\s*កូដ|កែ\s*កូដ|បង្កើត\s*កម្មវិធី|បង្កើត\s*app|python|javascript|typescript|react|html|css|sql|java|c\+\+|php|node\.?js|algorithm|debug|function|api|script|code)/i;

const STUDY_INTENT_REGEX =
  /(មេរៀន|ដោះស្រាយ\s*លំហាត់|លំហាត់|ពន្យល់\s*មេរៀន|ពន្យល់|សិក្សា|រៀន|រូបមន្ត|អាំងតេក្រាល|ដេរីវេ|សមីការ|គណិត|រូបវិទ្យា|គីមី|ជីវវិទ្យា|រស្មីសំយោគ|អក្សរសាស្ត្រ|សូរសព្ទ|របៀបអាន|បកប្រែ|lesson|homework|solve|explain|formula|math|physics|chemistry|biology|study|pronunc|phonetic)/i;

const CASUAL_INTENT_REGEX =
  /^(សួស្តី|សួស្ដី|ជម្រាបសួរ|ហេឡូ|អរគុណ|ល្អណាស់|លេងសើច|និយាយលេង|រឿងកំប្លែង|កំប្លែង|hello|hi|hey|yo|thanks|thank you|joke|tell me a joke)/i;

const DEEP_INTENT_REGEX =
  /(ស្រាវជ្រាវ|វិភាគ|លម្អិត|ស៊ីជម្រៅ|ផ្ទៀងផ្ទាត់|ប្រៀបធៀប|ផែនការ|យុទ្ធសាស្ត្រ|សរសេរកូដ|កូដ|តែងសេចក្តី|តែងសេចក្ដី|អាំងតេក្រាល|ដេរីវេ|រូបមន្ត|រូបវិទ្យា|គីមី|ជីវវិទ្យា|សេដ្ឋកិច្ច|architecture|algorithm|debug|essay|proof|analyze|compare|research|deep)/i;

const IMAGE_INTENT_REGEX =
  /(រូបភាពពិត|ដាក់រូប(?:ភាព)?ពិត|បង្ហាញរូប(?:ភាព)?|រូបភាព|ដាក់រូប|មានរូប|រូបមើល|រូបគំរូ|ដ្យាក្រាម|photo|picture|image|diagram|visual)/i;

/**
 * Classifies the user's request so the AI applies the right specialty skill
 * and NEVER glues random unrelated Wikipedia sources onto creative/casual/coding replies.
 */
export function classifyTaskSpecialty(text: string, useCanvas: boolean): TaskSpecialty {
  if (useCanvas) return 'canvas';
  const clean = (text ?? '').trim();
  if (!clean) return 'casual';
  if (CANVAS_INTENT_REGEX.test(clean)) return 'canvas';
  if (IMAGE_GEN_INTENT_REGEX.test(clean)) return 'image_gen';
  if (ESSAY_INTENT_REGEX.test(clean)) return 'essay';
  if (CODING_INTENT_REGEX.test(clean) && !SEARCH_INTENT_REGEX.test(clean)) return 'coding';
  if (SEARCH_INTENT_REGEX.test(clean)) return 'research';
  if (STUDY_INTENT_REGEX.test(clean)) return 'study';
  if (CASUAL_INTENT_REGEX.test(clean) || clean.length < 18) return 'casual';
  return 'casual';
}

/**
 * Decides whether to generate a brand-new bespoke free AI image right inside chat.
 */
export function shouldGenerateFreeImage(text: string, useCanvas: boolean): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  return IMAGE_GEN_INTENT_REGEX.test(clean);
}

/**
 * Decides whether to attach Google Search grounding.
 * Keeps casual chat / greetings / jokes / essays / coding / image gen clean and fast.
 */
export function shouldEnableWebSearch(text: string, mode: ResearchMode): boolean {
  const clean = (text ?? '').trim();
  if (!clean) return false;
  const specialty = classifyTaskSpecialty(clean, false);
  if (
    specialty === 'canvas' ||
    specialty === 'image_gen' ||
    specialty === 'essay' ||
    specialty === 'coding' ||
    specialty === 'casual'
  ) {
    return false;
  }
  if (SEARCH_INTENT_REGEX.test(clean)) return true;
  return mode === 'deep' && specialty === 'research';
}

/**
 * Routes the unified mode selector ('auto' | 'fast' | 'deep' | 'canvas') into the
 * effective execution mode ('fast' | 'deep') and whether live Canvas website mode runs.
 */
export function resolveEffectiveRequestMode(
  selectedMode: AssistantMode,
  text: string
): { mode: ResearchMode; useCanvas: boolean } {
  const clean = (text ?? '').trim();
  if (selectedMode === 'canvas') {
    return { mode: 'deep', useCanvas: true };
  }
  if (selectedMode === 'deep') {
    return { mode: 'deep', useCanvas: false };
  }
  if (selectedMode === 'fast') {
    return { mode: 'fast', useCanvas: false };
  }
  // 'auto': adapt smartly to the user's request
  if (CANVAS_INTENT_REGEX.test(clean)) {
    return { mode: 'deep', useCanvas: true };
  }
  if (DEEP_INTENT_REGEX.test(clean) || clean.length >= 140) {
    return { mode: 'deep', useCanvas: false };
  }
  return { mode: 'fast', useCanvas: false };
}

/**
 * Detects when the user asks to explain a factual lesson or topic with real reference photos/diagrams.
 * Skips when the user wants a newly AI-generated image instead.
 */
export function shouldFetchLessonImages(text: string, useCanvas: boolean): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  if (IMAGE_GEN_INTENT_REGEX.test(clean)) return false;
  return IMAGE_INTENT_REGEX.test(clean);
}

/**
 * Detects when live public encyclopedia / factual reference lookup should enrich the reply.
 * Strictly skips casual chat, jokes, stories, essays, coding, and image generation so unrelated
 * Wikipedia sources never stick to answers that do not need them.
 */
export function shouldFetchPublicResearch(
  text: string,
  _mode: ResearchMode,
  useCanvas: boolean
): boolean {
  if (useCanvas) return false;
  const clean = (text ?? '').trim();
  if (!clean) return false;
  const specialty = classifyTaskSpecialty(clean, false);
  if (specialty === 'research') return true;
  if (specialty === 'study') {
    // Only look up references for explicit factual science/history/geography lessons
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
