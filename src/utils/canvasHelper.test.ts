import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureFullHtmlDocument,
  extractCanvasHtml,
  isTextReferenceFile,
  stripThaiCharacters,
} from './canvasHelper.ts';

test('stripThaiCharacters removes Thai letters while preserving Khmer and English', () => {
  const input = 'សួស្តី สวัสดี Hello กขคง 2026!';
  const output = stripThaiCharacters(input);
  assert.equal(output, 'សួស្តី  Hello  2026!');
  assert.equal(/[\u0E00-\u0E7F]/.test(output), false);
});

test('extractCanvasHtml pulls fenced html document and hides raw code from summary', () => {
  const raw =
    'ខ្ញុំបានបង្កើតទំព័រណែនាំរួចរាល់ហើយ។\n\n```html\n<!doctype html><html><body><h1>សួស្តី</h1></body></html>\n```';
  const result = extractCanvasHtml(raw);
  assert.ok(result.html?.includes('<h1>សួស្តី</h1>'));
  assert.equal(result.summary, 'ខ្ញុំបានបង្កើតទំព័រណែនាំរួចរាល់ហើយ។');
  assert.equal(result.summary.includes('<!doctype'), false);
});

test('extractCanvasHtml strips Thai inside both summary and generated html', () => {
  const raw = 'រួចរាល់ สวัสดี\n```html\n<html><body>សួស្តី ครับ</body></html>\n```';
  const result = extractCanvasHtml(raw);
  assert.equal(/[\u0E00-\u0E7F]/.test(result.summary), false);
  assert.equal(/[\u0E00-\u0E7F]/.test(result.html ?? ''), false);
});

test('extractCanvasHtml hides incomplete fenced html while streaming', () => {
  const partial = 'កំពុងសាងសង់ទំព័រ...\n```html\n<!doctype html><html><body>';
  const result = extractCanvasHtml(partial);
  assert.equal(result.html, null);
  assert.equal(result.summary, 'កំពុងសាងសង់ទំព័រ...');
});

test('ensureFullHtmlDocument wraps snippet cleanly', () => {
  const wrapped = ensureFullHtmlDocument('<div class="card">តេស្ត</div>');
  assert.ok(wrapped.startsWith('<!doctype html>'));
  assert.ok(wrapped.includes('<div class="card">តេស្ត</div>'));
});

test('isTextReferenceFile allows text/html/css/js/json reference files and rejects binaries', () => {
  assert.equal(isTextReferenceFile('index.html', 'text/html'), true);
  assert.equal(isTextReferenceFile('notes.md', ''), true);
  assert.equal(isTextReferenceFile('photo.png', 'image/png'), false);
  assert.equal(isTextReferenceFile('app.exe', 'application/octet-stream'), false);
});
