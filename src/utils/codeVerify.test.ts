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

test('verifyMarkdownCodeBlocks catches HTML, SVG, CSS, and JS runtime typos', () => {
  const badAssign = '```javascript\nconst total = ;\n```';
  assert.equal(verifyMarkdownCodeBlocks(badAssign).ok, false);

  const badConsole = '```javascript\nconsole.lag("hi");\n```';
  assert.equal(verifyMarkdownCodeBlocks(badConsole).ok, false);

  const badDom = '```javascript\nconst el = document.getElementByID("app");\n```';
  assert.equal(verifyMarkdownCodeBlocks(badDom).ok, false);

  const badListener = '```javascript\nbtn.addEventListner("click", fn);\n```';
  assert.equal(verifyMarkdownCodeBlocks(badListener).ok, false);

  const badHtml = '```html\n<!DOCTYPE html><html><body><div>hi</body>\n```';
  const htmlRes = verifyMarkdownCodeBlocks(badHtml);
  assert.equal(htmlRes.ok, false);
  assert.ok(htmlRes.issues.some((i) => i.message.includes('</html>')));
  assert.ok(htmlRes.issues.some((i) => i.message.includes('<div>')));

  const badInlineScript = '```html\n<html><body><script>const x = ;</script></body></html>\n```';
  assert.equal(verifyMarkdownCodeBlocks(badInlineScript).ok, false);

  const goodHtml = '```html\n<!DOCTYPE html><html><head><style>.a { color: red; }</style></head><body><div>ok</div><script>const x = 1; console.log(x);</script></body></html>\n```';
  assert.equal(verifyMarkdownCodeBlocks(goodHtml).ok, true);

  const badSvg = '```svg\n<svg xmlns="http://www.w3.org/2000/svg"><g><rect /></svg>\n```';
  const svgRes = verifyMarkdownCodeBlocks(badSvg);
  assert.equal(svgRes.ok, false);
  assert.ok(svgRes.issues.some((i) => i.message.includes('viewBox')));
  assert.ok(svgRes.issues.some((i) => i.message.includes('<g>')));

  const badCss = '```css\n.card { color: #111;\n```';
  assert.equal(verifyMarkdownCodeBlocks(badCss).ok, false);

  const goodCss = '```css\n.card { color: #111; } /* { ignored } */\n```';
  assert.equal(verifyMarkdownCodeBlocks(goodCss).ok, true);
});

