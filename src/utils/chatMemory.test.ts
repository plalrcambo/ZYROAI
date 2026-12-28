import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMemoryPromptContext,
  classifyTaskSpecialty,
  extractRememberedQuestions,
  filterSafeImageResults,
  resolveEffectiveRequestMode,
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

test('resolveEffectiveRequestMode routes auto, fast, deep, and canvas modes accurately', () => {
  assert.deepEqual(resolveEffectiveRequestMode('fast', 'បង្កើតវេបសាយលក់កាហ្វេ'), {
    mode: 'fast',
    useCanvas: false,
  });
  assert.deepEqual(resolveEffectiveRequestMode('deep', 'សួរស្តី'), {
    mode: 'deep',
    useCanvas: false,
  });
  assert.deepEqual(resolveEffectiveRequestMode('canvas', 'ជួយធ្វើទំព័រដើម'), {
    mode: 'deep',
    useCanvas: true,
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'សួរស្តី'), {
    mode: 'fast',
    useCanvas: false,
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'ជួយបង្កើតវេបសាយហាងផ្កាឲ្យស្អាត'), {
    mode: 'deep',
    useCanvas: true,
  });
  assert.deepEqual(resolveEffectiveRequestMode('auto', 'ស្រាវជ្រាវអំពីប្រវត្តិអង្គរវត្តឲ្យលម្អិត'), {
    mode: 'deep',
    useCanvas: false,
  });
});

test('shouldFetchLessonImages detects requests for real pictures or diagrams outside Canvas and image gen', () => {
  assert.equal(shouldFetchLessonImages('ពន្យល់មេរៀនរុក្ខជាតិ ហើយដាក់រូបភាពឲ្យមើលផង', false), true);
  assert.equal(shouldFetchLessonImages('Show a diagram of the solar system', false), true);
  assert.equal(shouldFetchLessonImages('បង្កើតរូបភាពឆ្មាគួរឲ្យស្រឡាញ់', false), false);
  assert.equal(shouldFetchLessonImages('ដាក់រូបភាពក្នុងវេបសាយ', true), false);
  assert.equal(shouldFetchLessonImages('ដោះស្រាយ 2x + 4 = 10', false), false);
});

test('shouldGenerateFreeImage and classifyTaskSpecialty route specialties accurately', () => {
  assert.equal(shouldGenerateFreeImage('បង្កើតរូបភាពប្រាសាទអង្គរវត្តពេលថ្ងៃរះ', false), true);
  assert.equal(shouldGenerateFreeImage('Draw a glowing lotus at sunset', false), true);
  assert.equal(shouldGenerateFreeImage('ពន្យល់មេរៀនរស្មីសំយោគ និងដាក់រូបភាពពិត', false), false);
  assert.equal(classifyTaskSpecialty('តែងសេចក្តីអំពីការអានសៀវភៅ', false), 'essay');
  assert.equal(classifyTaskSpecialty('សរសេរកូដ Python គណនា Fibonacci', false), 'coding');
  assert.equal(classifyTaskSpecialty('និយាយលេងសើចបន្តិចមកបង', false), 'casual');
  assert.equal(classifyTaskSpecialty('បង្កើតរូបភាពតុក្កតាខ្មែរ', false), 'image_gen');
  assert.equal(classifyTaskSpecialty('ស្រាវជ្រាវអំពីប្រវត្តិអង្គរវត្ត', false), 'research');
  assert.equal(classifyTaskSpecialty('ដោះស្រាយលំហាត់ 2x + 3 = 9', false), 'study');
});

test('shouldFetchPublicResearch triggers only for factual research queries and skips essays/jokes/coding', () => {
  assert.equal(shouldFetchPublicResearch('សួរស្តី', 'fast', false), false);
  assert.equal(shouldFetchPublicResearch('និទានរឿងកំប្លែងខ្លីមួយ', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('តែងសេចក្តីអំពីការគោរពឪពុកម្ដាយ', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('សរសេរកូដ JavaScript todo app', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('បង្កើតរូបភាពនាគមាស', 'deep', false), false);
  assert.equal(shouldFetchPublicResearch('ស្រាវជ្រាវអំពីបារាយណ៍សម័យអង្គរ', 'fast', false), true);
  assert.equal(shouldFetchPublicResearch('ពន្យល់ដំណើរការរស្មីសំយោគ', 'deep', false), true);
  assert.equal(shouldFetchPublicResearch('បង្កើតវេបសាយ', 'deep', true), false);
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

