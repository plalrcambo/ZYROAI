import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMemoryPromptContext,
  classifyTaskSpecialty,
  extractRememberedQuestions,
  filterSafeImageResults,
  isDocumentTaskPrompt,
  isLogoDesignPrompt,
  isSimpleGreeting,
  isWebsiteBuildPrompt,
  resolveEffectiveRequestMode,
  resolveChatModelTier,
  resolveThinkingLevel,
  shouldDrawPaperDiagram,
  shouldEnableWebSearch,
  shouldFetchLessonImages,
  shouldFetchPublicResearch,
  shouldGenerateFreeImage,
} from './chatMemory';
import type { ChatConversation } from '../types';

test('shouldEnableWebSearch skips web search for greetings, jokes, essays, coding, and image gen', () => {
  assert.equal(shouldEnableWebSearch('សួរស្តី', 'fast'), false);
  assert.equal(shouldEnableWebSearch('សួរស្តី', 'deep'), false);
  assert.equal(shouldEnableWebSearch('ដោះស្រាយ 2x + 5 = 11', 'fast'), false);
  assert.equal(shouldEnableWebSearch('តែងសេចក្តីអំពីការសិក្សា', 'deep'), false);
  assert.equal(shouldEnableWebSearch('សរសេរកូដ Python sort list', 'deep'), false);
  assert.equal(shouldEnableWebSearch('បង្កើតរូបប្រាសាទអង្គរវត្ត', 'deep'), false);
  assert.equal(shouldEnableWebSearch('ព័ត៌មានថ្មីថ្ងៃនេះ', 'fast'), true);
  assert.equal(shouldEnableWebSearch('Check https://example.com', 'fast'), true);
});

test('extractRememberedQuestions deduplicates and sorts newest first', () => {
  const conversations: ChatConversation[] = [
    {
      id: 'c1',
      title: 'Old chat',
      mode: 'fast',
      createdAt: '2026-12-26T00:00:00.000Z',
      updatedAt: '2026-12-26T01:00:00.000Z',
      messages: [
        { id: 'm1', role: 'user', content: 'សំណួរទី ១', createdAt: '2026-12-26T00:00:00.000Z' },
        { id: 'm2', role: 'assistant', content: 'ចម្លើយទី ១', createdAt: '2026-12-26T00:01:00.000Z' },
        { id: 'm3', role: 'user', content: 'សួរស្តី', createdAt: '2026-12-26T00:05:00.000Z' },
      ],
    },
    {
      id: 'c2',
      title: 'New chat',
      mode: 'fast',
      createdAt: '2026-12-27T00:00:00.000Z',
      updatedAt: '2026-12-27T01:00:00.000Z',
      messages: [
        { id: 'm4', role: 'user', content: 'សួរស្តី', createdAt: '2026-12-27T00:00:00.000Z' },
        { id: 'm5', role: 'user', content: 'អាំងតេក្រាល ∫ x dx', createdAt: '2026-12-27T00:02:00.000Z' },
      ],
    },
  ];

  const remembered = extractRememberedQuestions(conversations);
  assert.equal(remembered.length, 3);
  assert.equal(remembered[0].question, 'អាំងតេក្រាល ∫ x dx');
  assert.equal(remembered[1].question, 'សួរស្តី');
  assert.equal(remembered[1].conversationId, 'c2');
  assert.equal(remembered[2].question, 'សំណួរទី ១');
});

test('buildMemoryPromptContext formats numbered memory list and skips empty inputs', () => {
  assert.equal(buildMemoryPromptContext([]), '');
  const ctx = buildMemoryPromptContext([
    { question: 'ខ្ញុំឈ្មោះសុខា' },
    { question: 'ដោះស្រាយ 2x = 6' },
  ]);
  assert.match(ctx, /1\. ខ្ញុំឈ្មោះសុខា/);
  assert.match(ctx, /2\. ដោះស្រាយ 2x = 6/);
});

test('resolveEffectiveRequestMode routes auto, fast, deep, and all specialist skills accurately', () => {
  assert.deepEqual(resolveEffectiveRequestMode('fast', 'Write Python code'), {
    mode: 'fast',
    useCanvas: false,
    specialty: 'coding',
  });
  assert.deepEqual(resolveEffectiveRequestMode('deep', 'សួរស្តី'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'casual',
  });
  assert.deepEqual(resolveEffectiveRequestMode('code', 'Build a REST API in Node'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'coding',
  });
  assert.deepEqual(resolveEffectiveRequestMode('writing', 'Polish my email'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'essay',
  });
  assert.deepEqual(resolveEffectiveRequestMode('quiz', 'Photosynthesis'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'quiz',
  });
  assert.deepEqual(resolveEffectiveRequestMode('translate', 'Good morning to Khmer'), {
    mode: 'fast',
    useCanvas: false,
    specialty: 'translate',
  });
  assert.deepEqual(resolveEffectiveRequestMode('data', 'Summarize these sales rows'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'data',
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'សួរស្តី'), {
    mode: 'fast',
    useCanvas: false,
    specialty: 'casual',
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'Create a quiz about algebra'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'quiz',
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'ស្រាវជ្រាវអំពីប្រវត្តិអង្គរវត្តឲ្យលម្អិត'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'research',
  });
});

test('shouldFetchLessonImages detects requests for real pictures or diagrams outside image gen', () => {
  assert.equal(shouldFetchLessonImages('ពន្យល់មេរៀនរុក្ខជាតិ ហើយដាក់រូបភាពឲ្យមើលផង', false), true);
  assert.equal(shouldFetchLessonImages('Show a diagram of the solar system', false), true);
  assert.equal(shouldFetchLessonImages('បង្កើតរូបភាពឆ្មាគួរឲ្យស្រឡាញ់', false), false);
  assert.equal(shouldFetchLessonImages('ដោះស្រាយ 2x + 4 = 10', false), false);
});

test('shouldGenerateFreeImage and classifyTaskSpecialty route specialties accurately', () => {
  assert.equal(shouldGenerateFreeImage('បង្កើតរូបភាពប្រាសាទអង្គរវត្តពេលថ្ងៃរះ', false), true);
  assert.equal(shouldGenerateFreeImage('Draw a glowing lotus at sunset', false), true);
  assert.equal(shouldGenerateFreeImage('ពន្យល់មេរៀនរស្មីសំយោគ និងដាក់រូបភាពពិត', false), false);
  assert.equal(classifyTaskSpecialty('តែងសេចក្តីអំពីការអានសៀវភៅ', false), 'essay');
  assert.equal(classifyTaskSpecialty('សរសេរកូដ Python គណនា Fibonacci', false), 'coding');
  assert.equal(classifyTaskSpecialty('Create flashcards for biology chapter 1', false), 'quiz');
  assert.equal(classifyTaskSpecialty('Translate Hello to Khmer with IPA', false), 'translate');
  assert.equal(classifyTaskSpecialty('Analyze this CSV and give Excel formulas', false), 'data');
  assert.equal(classifyTaskSpecialty('និយាយលេងសើចបន្តិចមកបង', false), 'casual');
  assert.equal(classifyTaskSpecialty('បង្កើតរូបភាពតុក្កតាខ្មែរ', false), 'image_gen');
  assert.equal(classifyTaskSpecialty('ស្រាវជ្រាវអំពីប្រវត្តិអង្គរវត្ត', false), 'research');
  assert.equal(classifyTaskSpecialty('ដោះស្រាយលំហាត់ 2x + 3 = 9', false), 'study');
});

test('shouldFetchPublicResearch triggers only for factual research queries and skips specialist non-research modes', () => {
  assert.equal(shouldFetchPublicResearch('សួរស្តី', 'fast', false), false);
  assert.equal(shouldFetchPublicResearch('និទានរឿងកំប្លែងខ្លីមួយ', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('តែងសេចក្តីអំពីការគោរពឪពុកម្ដាយ', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('សរសេរកូដ JavaScript todo app', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('Create a quiz about DNA', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('Translate Thank you to Khmer', 'fast', false), false);
  assert.equal(shouldFetchPublicResearch('Analyze this CSV file', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('បង្កើតរូបភាពនាគមាស', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('ស្រាវជ្រាវអំពីបារាយណ៍សម័យអង្គរ', 'fast', false), true);
  assert.equal(shouldFetchPublicResearch('ពន្យល់ដំណើរការរស្មីសំយោគ', 'deep', false), true);
});

test('filterSafeImageResults keeps only valid deduplicated https entries up to limit', () => {
  const res = filterSafeImageResults(
    [
      {
        url: 'http://insecure.example/a.jpg',
        thumbUrl: 'http://insecure.example/a-thumb.jpg',
        title: 'Bad',
        sourceUrl: 'http://insecure.example',
      },
      {
        url: 'https://upload.wikimedia.org/a.jpg',
        thumbUrl: 'https://upload.wikimedia.org/a-thumb.jpg',
        title: 'Angkor Wat',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:a.jpg',
      },
      {
        url: 'https://upload.wikimedia.org/a.jpg',
        thumbUrl: 'https://upload.wikimedia.org/a-thumb.jpg',
        title: 'Duplicate',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:a.jpg',
      },
      {
        url: 'https://upload.wikimedia.org/b.jpg',
        thumbUrl: 'https://upload.wikimedia.org/b-thumb.jpg',
        title: 'Bayon',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:b.jpg',
      },
    ],
    2
  );
  assert.equal(res.length, 2);
  assert.equal(res[0].title, 'Angkor Wat');
  assert.equal(res[1].title, 'Bayon');
});

test('isSimpleGreeting detects Khmer variants and multilingual greetings without catching real tasks', () => {
  assert.equal(isSimpleGreeting('សួរស្តី'), true);
  assert.equal(isSimpleGreeting('សួស្តីបង'), true);
  assert.equal(isSimpleGreeting('ជំរាបសួរ'), true);
  assert.equal(isSimpleGreeting('hi'), true);
  assert.equal(isSimpleGreeting('Hello ZYROAI!'), true);
  assert.equal(isSimpleGreeting('Thank you so much'), true);
  assert.equal(isSimpleGreeting('こんにちは'), true);
  assert.equal(isSimpleGreeting('សួរស្តី ជួយដោះស្រាយ 2x + 5 = 11'), false);
  assert.equal(isSimpleGreeting('Hello, write a Python script for sorting'), false);
});

test('resolveThinkingLevel and resolveChatModelTier keep greetings fast and upgrade coding/security/deep tasks', () => {
  assert.equal(
    resolveChatModelTier({ text: 'សួរស្តី', mode: 'fast', specialty: 'casual' }),
    'fast'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'សួរស្តី', mode: 'fast', specialty: 'casual' }),
    'minimal'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'hi', mode: 'deep', specialty: 'casual' }),
    'minimal'
  );
  assert.equal(
    resolveChatModelTier({ text: 'Write a JS reverse string helper', mode: 'fast', specialty: 'coding' }),
    'smart'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'Write a JS reverse string helper', mode: 'fast', specialty: 'coding' }),
    'low'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'Write a JS reverse string helper', mode: 'deep', specialty: 'coding' }),
    'medium'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'Debug this async race condition in Node', mode: 'deep', specialty: 'coding' }),
    'high'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'a'.repeat(1100), mode: 'deep', specialty: 'casual' }),
    'high'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'Solve x^2 - 5x + 6 = 0', mode: 'fast', specialty: 'study', mathCoachMode: true }),
    'medium'
  );
});

test('security mode and defensive intent route to Security Shield brain', () => {
  assert.deepEqual(resolveEffectiveRequestMode('security', 'Check my Express API for SQL risks'), {
    mode: 'deep',
    useCanvas: false,
    specialty: 'security',
  });
  assert.equal(
    classifyTaskSpecialty('ជួយឆែកកូដការពារវេបសាយខ្ញុំកុំឱ្យមានចន្លោះប្រហោង', false),
    'security'
  );
  assert.equal(
    classifyTaskSpecialty('Audit this website security for XSS and CSRF', false),
    'security'
  );
  assert.equal(shouldEnableWebSearch('Check my website security', 'deep'), false);
  assert.equal(
    resolveChatModelTier({ text: 'Review auth middleware', mode: 'deep', specialty: 'security' }),
    'smart'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'Review auth middleware', mode: 'deep', specialty: 'security' }),
    'medium'
  );
  assert.equal(
    resolveThinkingLevel({ text: 'a'.repeat(1100), mode: 'deep', specialty: 'security' }),
    'high'
  );
});

test('geometry drawing routes to paper diagram engine and logos route to Brand Studio', () => {
  assert.equal(classifyTaskSpecialty('គូសរូបត្រីកោណ', false), 'diagram');
  assert.equal(shouldDrawPaperDiagram('គូសរូបត្រីកោណកែង ABC ដែល AB = 6cm, BC = 8cm', false), true);
  assert.equal(shouldGenerateFreeImage('គូសរូបត្រីកោណកែង ABC', false), false);
  assert.equal(shouldFetchLessonImages('គូសរូបត្រីកោណ', false), false);
  assert.equal(shouldEnableWebSearch('គូសរូបត្រីកោណ', 'deep'), false);
  assert.equal(shouldDrawPaperDiagram('Draw a right triangle ABC with base 8cm', false), true);
  assert.equal(isLogoDesignPrompt('បង្កើតឡូហ្គោក្រុមហ៊ុនបេតុងសម័យមួយ'), true);
  assert.equal(classifyTaskSpecialty('បង្កើតរូបឡូហ្គោបេតុងសម័យមួយ', false), 'image_gen');
  assert.equal(shouldDrawPaperDiagram('បង្កើតឡូហ្គោក្រុមហ៊ុនបេតុងសម័យមួយ', false), false);
  assert.equal(shouldGenerateFreeImage('បង្កើតរូបឡូហ្គោបេតុងសម័យមួយ', false), true);
  assert.equal(shouldFetchLessonImages('បង្កើតឡូហ្គោក្រុមហ៊ុនបេតុងសម័យមួយ', false), false);
  assert.equal(isLogoDesignPrompt('តើអ្នកអាចបង្កើត logo ឲ្យខ្ញុំមួយបានទេ ឈ្មោះ ZYROAI'), true);
  assert.equal(shouldGenerateFreeImage('តើអ្នកអាចបង្កើត logo ឲ្យខ្ញុំមួយបានទេ ឈ្មោះ ZYROAI', false), true);
  assert.equal(shouldFetchLessonImages('តើអ្នកអាចបង្កើត logo ឲ្យខ្ញុំមួយបានទេ ឈ្មោះ ZYROAI', false), false);
  assert.equal(shouldGenerateFreeImage('មិចទៅជាចឹងវិញ ឲ្យបង្កើត logo ចេញរូបភាព', false), true);
  assert.equal(shouldFetchLessonImages('មិចទៅជាចឹងវិញ ឲ្យបង្កើត logo ចេញរូបភាព', false), false);
  assert.equal(shouldGenerateFreeImage('ធ្វើជារូបភាពមកបង', false), true);
  assert.equal(shouldFetchLessonImages('ធ្វើជារូបភាពមកបង', false), false);
});

test('map drawing routes to paper diagram engine and document intent detects reports/edits', () => {
  assert.equal(shouldDrawPaperDiagram('គូសផែនទីសាលារៀនឱ្យច្បាស់', false), true);
  assert.equal(classifyTaskSpecialty('គូសផែនទីប្រព័ន្ធវេបសាយ', false), 'diagram');
  assert.equal(shouldDrawPaperDiagram('Draw a clear roadmap for learning React', false), true);
  assert.equal(shouldDrawPaperDiagram('Create a campus map with library and lab', false), true);
  assert.equal(shouldDrawPaperDiagram('Design an architecture diagram for my API', false), true);
  assert.equal(isDocumentTaskPrompt('ជួយបង្កើតឯកសាររបាយការណ៍ប្រចាំខែ'), true);
  assert.equal(isDocumentTaskPrompt('កែសម្រួលឯកសារនេះឱ្យបានស្អាត'), true);
  assert.equal(isDocumentTaskPrompt('Create a proposal document for our app'), true);
  assert.equal(isDocumentTaskPrompt('Edit this report to be shorter'), true);
  assert.equal(isDocumentTaskPrompt('សួរស្តីបង'), false);
});

test('isWebsiteBuildPrompt detects real Khmer and English website building requests', () => {
  assert.equal(isWebsiteBuildPrompt('បង្កើតវេបសាយហាងកាហ្វេស្អាតមួយ'), true);
  assert.equal(isWebsiteBuildPrompt('ធ្វើវេបសាយលក់ទំនិញអនឡាញ'), true);
  assert.equal(isWebsiteBuildPrompt('Build a responsive landing page for my coffee shop'), true);
  assert.equal(isWebsiteBuildPrompt('Create an interactive portfolio website'), true);
  assert.equal(isWebsiteBuildPrompt('សួរស្តីបង'), false);
  assert.equal(
    resolveThinkingLevel({
      text: 'បង្កើតវេបសាយហាងកាហ្វេ',
      mode: 'fast',
      specialty: 'coding',
    }),
    'medium'
  );
  assert.equal(
    resolveThinkingLevel({
      text: 'Build a modern e-commerce website',
      mode: 'deep',
      specialty: 'coding',
    }),
    'high'
  );
});

