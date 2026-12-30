import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyMarkdownCodeBlocks } from './codeVerify.ts';

test('verifyMarkdownCodeBlocks catches double-dot syntax bug like ..toFixed', () => {
  const md = [
    'Here is the code:',
    '```javascript',
    'const msg = `c² = ${(a*a + b*b)..toFixed ? (a*a + b*b).toFixed(2) : (a*a + b*b)}`;',
    '```',
  ].join('\n');

  const res = verifyMarkdownCodeBlocks(md);
  assert.equal(res.ok, false);
  assert.equal(res.checkedBlocks, 1);
  assert.ok(res.issues.some((i) => i.message.includes('double dot')));
});

test('verifyMarkdownCodeBlocks catches missing res in return.status(400)', () => {
  const md = [
    '```javascript',
    'app.get("/api", (req, res) => {',
    '  if (!req.query.id) return.status(400).json({ error: "bad" });',
    '});',
    '```',
  ].join('\n');

  const res = verifyMarkdownCodeBlocks(md);
  assert.equal(res.ok, false);
  assert.ok(res.issues.some((i) => i.message.includes('return.status')));
});

test('verifyMarkdownCodeBlocks ignores JS spread operator and dots inside strings/comments', () => {
  const md = [
    '```javascript',
    'const arr = [...items, "wait..done"]; // foo..bar',
    'const out = `c² = ${Number.isInteger(c) ? c : c.toFixed(2)}`;',
    'export function add(a, b) { return a + b; }',
    '```',
  ].join('\n');

  const res = verifyMarkdownCodeBlocks(md);
  assert.equal(res.ok, true);
  assert.equal(res.issues.length, 0);
});

test('verifyMarkdownCodeBlocks catches unbalanced brackets, invalid JSON, and Python JS operators', () => {
  const badJson = '```json\n{ "a": 1, }\n```';
  assert.equal(verifyMarkdownCodeBlocks(badJson).ok, false);

  const badPy = '```python\nif a === b && c != d:\n    print(a)\n```';
  assert.equal(verifyMarkdownCodeBlocks(badPy).ok, false);

  const badBrace = '```typescript\nfunction f() {\n  const x = (1 + 2;\n}\n```';
  assert.equal(verifyMarkdownCodeBlocks(badBrace).ok, false);

  const goodPy = '```python\ndef add(a, b):\n    # check a === b inside comment\n    return a + b\n```';
  assert.equal(verifyMarkdownCodeBlocks(goodPy).ok, true);
});
