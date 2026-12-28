import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSolutionMarkdown,
  sanitizeSafeUrl,
  extractDomain,
  deduplicateSources,
  parseReferenceUrls,
  validateAttachment,
  validateLessonInput,
  buildLessonTitle,
} from './solutionParser';

test('parseSolutionMarkdown extracts all structured Khmer sections accurately', () => {
  const sample = `
## ចម្លើយសង្ខេប
តម្លៃ $x = 3$ ឬ $x = -2$។

## ដំណោះស្រាយតាមជំហាន
1. ដោះស្រាយ $x^2 - x - 6 = 0$
2. បំបែកជាផលគុណ $(x - 3)(x + 2) = 0$

## ការផ្ទៀងផ្ទាត់ចម្លើយ
ជំនួស $x = 3$: $9 - 3 - 6 = 0$ ត្រឹមត្រូវ។

## គំនិតគន្លឹះ
- ប្រើវិធីបំបែកផលគុណ ឬឌីស្គ្រីមីណង់ $\\Delta$

## កំហុសដែលគួរជៀសវាង
- ភ្លេចពិនិត្យសញ្ញាដកនៅពេលទាញឫស
`;

  const parsed = parseSolutionMarkdown(sample);
  assert.equal(parsed.hasStructuredSections, true);
  assert.equal(parsed.finalAnswer, 'តម្លៃ $x = 3$ ឬ $x = -2$។');
  assert.match(parsed.stepsMarkdown, /\(x - 3\)\(x \+ 2\) = 0/);
  assert.match(parsed.verification, /9 - 3 - 6 = 0/);
  assert.match(parsed.keyTakeaways, /ឌីស្គ្រីមីណង់/);
  assert.match(parsed.commonPitfalls, /ភ្លេចពិនិត្យសញ្ញាដក/);
});

test('parseSolutionMarkdown ignores headings inside fenced code blocks', () => {
  const sample = `## ចម្លើយសង្ខេប
បានបង្ហាញកូដខាងក្រោម៖

## ដំណោះស្រាយតាមជំហាន
\`\`\`markdown
## ចម្លើយសង្ខេប
នេះមិនមែនជាផ្នែកថ្មីទេ
\`\`\`
`;

  const parsed = parseSolutionMarkdown(sample);
  assert.equal(parsed.finalAnswer, 'បានបង្ហាញកូដខាងក្រោម៖');
  assert.match(parsed.stepsMarkdown, /នេះមិនមែនជាផ្នែកថ្មីទេ/);
});

test('sanitizeSafeUrl rejects unsafe schemes and preserves http/https', () => {
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeSafeUrl('not a url'), null);
  assert.equal(sanitizeSafeUrl('https://www.khanacademy.org/math'), 'https://www.khanacademy.org/math');
  assert.equal(extractDomain('https://www.wikipedia.org/wiki/Angkor'), 'wikipedia.org');
});

test('deduplicateSources strips duplicates and drops unsafe entries', () => {
  const deduped = deduplicateSources([
    { url: 'https://www.example.com/a', title: 'Example A' },
    { url: 'https://www.example.com/a', title: 'Duplicate A' },
    { url: 'javascript:void(0)', title: 'Bad' },
    { url: 'https://physics.info/motion/' },
  ]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].title, 'Example A');
  assert.equal(deduped[1].domain, 'physics.info');
  assert.equal(deduped[1].title, 'physics.info');
});

test('parseReferenceUrls separates valid URLs from invalid tokens and caps at 5', () => {
  const result = parseReferenceUrls(`
    https://a.org https://b.org ftp://bad.org https://c.org
    https://d.org https://e.org https://f.org invalid-url
  `);
  assert.equal(result.valid.length, 5);
  assert.deepEqual(result.invalid, ['ftp://bad.org', 'invalid-url']);
});

test('validateAttachment enforces allowed MIME types and 8MB ceiling', () => {
  assert.equal(validateAttachment({ name: 'hw.png', type: 'image/png', size: 1024 }).ok, true);
  assert.equal(validateAttachment({ name: 'hw.pdf', type: 'application/pdf', size: 2048 }).ok, true);
  assert.equal(validateAttachment({ name: 'hw.exe', type: 'application/octet-stream', size: 100 }).ok, false);
  assert.equal(validateAttachment({ name: 'big.jpg', type: 'image/jpeg', size: 10 * 1024 * 1024 }).ok, false);
});

test('validateLessonInput rejects empty submissions and accepts valid text or attachments', () => {
  assert.equal(validateLessonInput('   ', false).ok, false);
  assert.equal(validateLessonInput('a', false).ok, false);
  assert.equal(validateLessonInput('', true).ok, true);
  assert.equal(validateLessonInput('ដោះស្រាយសមីការ 2x + 3 = 7', false).ok, true);
  assert.equal(buildLessonTitle('', 'exam.jpg'), 'Lesson from exam.jpg');
});
