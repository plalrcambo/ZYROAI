import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultFollowUpBranches,
  isExplicitAnswerReveal,
  isMathHomeworkPrompt,
  parseTutorBlocks,
  sanitizeMathKhmerOverlap,
} from './tutorFlow';

test('isMathHomeworkPrompt enters coach mode for exercises but exits when user asks to reveal full answer', () => {
  assert.equal(isMathHomeworkPrompt('ដោះស្រាយសមីការ 2x + 5 = 11'), true);
  assert.equal(isMathHomeworkPrompt('គណនាអាំងតេក្រាល ∫ x^2 dx'), true);
  assert.equal(isMathHomeworkPrompt('Solve 3x^2 - 5x + 2 = 0'), true);
  assert.equal(isMathHomeworkPrompt('សូមបង្ហាញចម្លើយពេញលេញនៃសមីការ 2x + 5 = 11'), false);
  assert.equal(isExplicitAnswerReveal('មើលចម្លើយពេញលេញ និងផ្ទៀងផ្ទាត់ ២ វិធី'), true);
  assert.equal(isMathHomeworkPrompt('តែងសេចក្តីអំពីការអានសៀវភៅ'), false);
  assert.equal(isMathHomeworkPrompt('សួស្តីបង'), false);
});

test('sanitizeMathKhmerOverlap pulls stray Khmer words out of LaTeX delimiters', () => {
  const input = 'ចម្លើយ $x + \\text{ចំនួន} = 5$ និង $$\\text{តម្លៃ} y = 2x + 1$$';
  const out = sanitizeMathKhmerOverlap(input);
  const mathSpans = out.match(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g) ?? [];
  assert.ok(mathSpans.length >= 2);
  for (const span of mathSpans) {
    assert.equal(/[\u1780-\u17FF]/.test(span), false, `Found Khmer inside math span: ${span}`);
  }
  assert.ok(out.includes('x +'));
  assert.ok(out.includes('y = 2x + 1'));
  assert.equal(
    sanitizeMathKhmerOverlap('$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$'),
    '$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$'
  );
});

test('parseTutorBlocks extracts summary and 3 branches and hides incomplete streaming markers', () => {
  const full = `### ការណែនាំ\nពន្យល់លម្អិត\n\n:::summary\nចងចាំរូបមន្ត $ax + b = 0$ ហើយបំបែកអថេរ $x$។\n:::\n\n:::branches\n- ពន្យល់ជំហានបន្ទាប់ | ជួយពន្យល់ជំហានបន្ទាប់\n- មើលចម្លើយពេញលេញ | សូមបង្ហាញចម្លើយពេញលេញ\n- លំហាត់ស្រដៀងគ្នា | បង្កើតលំហាត់ស្រដៀងគ្នា ២\n:::`;
  const parsed = parseTutorBlocks(full);
  assert.ok(parsed.bodyMarkdown.includes('### ការណែនាំ'));
  assert.equal(parsed.bodyMarkdown.includes(':::'), false);
  assert.ok(parsed.summaryText?.includes('ចងចាំរូបមន្ត'));
  assert.equal(parsed.branches.length, 3);
  assert.equal(parsed.branches[0].label, 'ពន្យល់ជំហានបន្ទាប់');

  const partial = 'កំពុងពន្យល់...\n:::summary\nកំពុងសរសេរ';
  const partialParsed = parseTutorBlocks(partial);
  assert.equal(partialParsed.bodyMarkdown, 'កំពុងពន្យល់...');
});

test('buildDefaultFollowUpBranches returns 3 tailored English follow-up actions', () => {
  const mathBranches = buildDefaultFollowUpBranches('study', true);
  assert.equal(mathBranches.length, 3);
  assert.ok(mathBranches[1].label.toLowerCase().includes('full solution'));

  const essayBranches = buildDefaultFollowUpBranches('essay', false);
  assert.equal(essayBranches.length, 3);
  assert.ok(essayBranches[0].label.toLowerCase().includes('examples'));
});
