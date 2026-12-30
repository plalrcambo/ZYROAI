import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportableDocument,
  buildPrintableHtmlDocument,
  extractFullHtmlCodeBlock,
  isExportableDocumentReply,
} from './documentExport.ts';

test('isExportableDocumentReply detects full HTML blocks, structured docs, and document prompts', () => {
  const htmlReply = 'Here is your site:\n```html\n<!DOCTYPE html><html><body><h1>Hi</h1></body></html>\n```';
  assert.equal(isExportableDocumentReply(htmlReply), true);
  assert.ok(extractFullHtmlCodeBlock(htmlReply)?.includes('<!DOCTYPE html>'));

  const shortDoc = '## Summary\nA short document drafted for review with clear sections and goals. '.repeat(3);
  assert.equal(isExportableDocumentReply(shortDoc, true), true);
  assert.equal(isExportableDocumentReply('Hello there! How can I help today?', false), false);

  const structuredReport = [
    '# Project Report',
    '## Overview',
    'A'.repeat(260),
    '## Key Results',
    'B'.repeat(200),
  ].join('\n\n');
  assert.equal(isExportableDocumentReply(structuredReport), true);
});

test('buildPrintableHtmlDocument escapes HTML safely and embeds Google Sans Khmer font', () => {
  const doc = buildExportableDocument('# Lesson Plan\n\n- Point <script>alert(1)</script>\n- **Bold** item');
  const html = buildPrintableHtmlDocument(doc.title, doc.markdown);
  assert.ok(html.includes('Google Sans'));
  assert.ok(html.includes('Noto Sans Khmer'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('<strong>Bold</strong>'));
});
