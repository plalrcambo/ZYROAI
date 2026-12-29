import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoWrapBareLatex,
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
  assert.equal(isMathHomeworkPrompt('1 + 1 ស្មើប៉ុន្មាន?'), false);
  assert.equal(isMathHomeworkPrompt('What is 2 + 2?'), false);
  assert.equal(isMathHomeworkPrompt('How do I set up a well-known e-mail server with UI/UX?'), false);
  assert.equal(isMathHomeworkPrompt('Plan for 2025-01-01 to 2025-12-31'), false);
  assert.equal(isMathHomeworkPrompt('2x + 5 = 11'), true);
  assert.equal(isMathHomeworkPrompt('5 + 3 * 2 - 4'), true);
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
    '\n\n$$\nx = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}\n$$\n\n'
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

  const quizBranches = buildDefaultFollowUpBranches('quiz', false);
  assert.equal(quizBranches.length, 3);
  const translateBranches = buildDefaultFollowUpBranches('translate', false);
  assert.equal(translateBranches.length, 3);
  const dataBranches = buildDefaultFollowUpBranches('data', false);
  assert.equal(dataBranches.length, 3);
});

test('parseTutorBlocks extracts quiz and flashcards JSON blocks and hides partial streams', () => {
  const full = `Quick study set!\n\n:::quiz\n[\n  {\n    "question": "What is 2 + 2?",\n    "options": ["3", "4", "5", "6"],\n    "correctIndex": 1,\n    "explanation": "Two plus two equals four."\n  }\n]\n:::\n\n:::flashcards\n[\n  {\n    "front": "H2O",\n    "back": "Water",\n    "hint": "Two hydrogen, one oxygen"\n  }\n]\n:::`;
  const parsed = parseTutorBlocks(full);
  assert.equal(parsed.bodyMarkdown, 'Quick study set!');
  assert.equal(parsed.quizItems.length, 1);
  assert.equal(parsed.quizItems[0].correctIndex, 1);
  assert.equal(parsed.flashcards.length, 1);
  assert.equal(parsed.flashcards[0].front, 'H2O');
  assert.equal(parsed.flashcards[0].hint, 'Two hydrogen, one oxygen');

  const streamingQuiz = 'Intro text\n:::quiz\n[{"question": "Half';
  const streamingParsed = parseTutorBlocks(streamingQuiz);
  assert.equal(streamingParsed.bodyMarkdown, 'Intro text');
  assert.equal(streamingParsed.quizItems.length, 0);
});

test('autoWrapBareLatex wraps raw calculus formulas from quiz cards without breaking Khmer or existing math', () => {
  assert.equal(
    autoWrapBareLatex('ប្រសិនបើគេតាង u = \\cos x តើដេរីវេ du ស្មើនឹងប៉ុន្មាន?'),
    'ប្រសិនបើគេតាង $u = \\cos x$ តើដេរីវេ du ស្មើនឹងប៉ុន្មាន?'
  );
  assert.equal(
    autoWrapBareLatex('តើអាំងតេក្រាលមិនកំណត់នៃកន្សោម \\int \\frac{1}{1+u^2} du ស្មើនឹងប៉ុន្មាន?'),
    'តើអាំងតេក្រាលមិនកំណត់នៃកន្សោម $\\int \\frac{1}{1+u^2} du$ ស្មើនឹងប៉ុន្មាន?'
  );
  assert.equal(autoWrapBareLatex('-\\sin x dx'), '$-\\sin x dx$');
  assert.equal(autoWrapBareLatex('\\text{arcsec}(u) + C'), '$\\text{arcsec}(u) + C$');
  assert.equal(
    autoWrapBareLatex('តើលទ្ធផលនៃកន្សោម \\arctan(1) - \\arctan(-1) ស្មើនឹងប៉ុន្មាន?'),
    'តើលទ្ធផលនៃកន្សោម $\\arctan(1) - \\arctan(-1)$ ស្មើនឹងប៉ុន្មាន?'
  );
  assert.equal(autoWrapBareLatex('Already wrapped $u = \\cos x$ formula'), 'Already wrapped $u = \\cos x$ formula');
});

test('parseTutorBlocks repairs unescaped LaTeX inside quiz JSON and wraps formulas cleanly', () => {
  const raw = `:::quiz\n[{"question":"តើអាំងតេក្រាល \\int \\frac{1}{1+u^2} du ស្មើនឹងប៉ុន្មាន?","options":["\\arcsin(u) + C","\\ln|1+u^2| + C","\\arctan(u) + C","\\text{arcsec}(u) + C"],"correctIndex":2,"explanation":"ដេរីវេនៃ \\arctan(u) គឺ \\frac{1}{1+u^2}"}]\n:::`;
  const parsed = parseTutorBlocks(raw);
  assert.equal(parsed.quizItems.length, 1);
  assert.ok(parsed.quizItems[0].question.includes('$\\int \\frac{1}{1+u^2} du$'));
  assert.equal(parsed.quizItems[0].options[2], '$\\arctan(u) + C$');
  assert.equal(parsed.quizItems[0].options[3], '$\\text{arcsec}(u) + C$');
  assert.ok(parsed.quizItems[0].explanation.includes('$\\arctan(u)$'));
  assert.ok(parsed.quizItems[0].explanation.includes('$\\frac{1}{1+u^2}$'));
});

test('sanitizeMathKhmerOverlap unwraps desynced $$ blocks and recovers subsequent valid equations', () => {
  const broken =
    '\\sin x}{1 + \\cos^2 x} dx$$ បង្រួមភាគយក (Numerator) ចូលគ្នា៖ $$2I = \\int_{0}^{\\pi} \\frac{\\pi \\sin x}{1 + \\cos^2 x} dx$$ --- ### ជំហានទី ៤៖ ប្រើវិធីប្តូរអញ្ញាត';
  const cleaned = sanitizeMathKhmerOverlap(broken);
  // Stray prose is unwrapped, heading stays readable, AND the real equation right after is recovered as a display block!
  assert.ok(cleaned.includes('បង្រួមភាគយក'));
  assert.ok(cleaned.includes('### ជំហានទី ៤៖'));
  assert.ok(cleaned.includes('\n\n$$\n2I = \\int_{0}^{\\pi} \\frac{\\pi \\sin x}{1 + \\cos^2 x} dx\n$$\n\n'));

  const valid = 'យើងទទួលបាន $$2I = \\pi \\int_{0}^{\\pi} \\frac{\\sin x}{1 + \\cos^2 x} dx$$ បន្ទាប់មក';
  const normalized = sanitizeMathKhmerOverlap(valid);
  assert.ok(normalized.includes('\n\n$$\n2I = \\pi \\int_{0}^{\\pi} \\frac{\\sin x}{1 + \\cos^2 x} dx\n$$\n\n'));
  assert.ok(normalized.includes('បន្ទាប់មក'));
});

