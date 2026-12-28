import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeGeneratedSvg } from './svgSanitizer';

test('sanitizeGeneratedSvg extracts fenced SVG, adds xmlns, and strips scripts/handlers/external refs', () => {
  const dirty = `Here is your artwork:
\`\`\`svg
<svg viewBox="0 0 800 600" onload="alert(1)">
  <script>alert("xss")</script>
  <foreignObject><div>evil</div></foreignObject>
  <rect width="800" height="600" fill="#58CC02" onclick="evil()" />
  <image href="https://evil.example/track.png" width="10" height="10" />
  <use xlink:href="javascript:alert(2)" />
  <circle cx="400" cy="300" r="100" fill="#fff" />
</svg>
\`\`\``;
  const clean = sanitizeGeneratedSvg(dirty);
  assert.ok(clean);
  assert.ok(clean.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(clean.includes('<circle cx="400" cy="300" r="100" fill="#fff" />'));
  assert.equal(/script/i.test(clean), false);
  assert.equal(/foreignObject/i.test(clean), false);
  assert.equal(/onload|onclick/i.test(clean), false);
  assert.equal(/https:\/\/evil\.example/i.test(clean), false);
  assert.equal(/javascript:/i.test(clean), false);
});

test('sanitizeGeneratedSvg returns null when no svg element is present', () => {
  assert.equal(sanitizeGeneratedSvg('No artwork here!'), null);
  assert.equal(sanitizeGeneratedSvg(''), null);
});
