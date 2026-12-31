import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPreviewDocument,
  isPreviewableWebCode,
  resolveImageDimensions,
} from './websitePreview.ts';

test('resolveImageDimensions chooses portrait, square, widescreen, and default ratios', () => {
  assert.deepEqual(resolveImageDimensions('Create a phone wallpaper 9:16 of Angkor Wat'), {
    width: 768,
    height: 1024,
    aspectLabel: '3:4 Portrait',
  });
  assert.deepEqual(resolveImageDimensions('បង្កើតផូស្ទ័របញ្ឈរ'), {
    width: 768,
    height: 1024,
    aspectLabel: '3:4 Portrait',
  });
  assert.deepEqual(resolveImageDimensions('Make a square avatar 1:1'), {
    width: 1024,
    height: 1024,
    aspectLabel: '1:1 Square',
  });
  assert.deepEqual(resolveImageDimensions('Design a YouTube banner 16:9'), {
    width: 1280,
    height: 720,
    aspectLabel: '16:9 Wide',
  });
  assert.deepEqual(resolveImageDimensions('Sunset over mountains'), {
    width: 1024,
    height: 768,
    aspectLabel: '4:3',
  });
});

test('isPreviewableWebCode detects real HTML and SVG code blocks only', () => {
  assert.equal(isPreviewableWebCode('html', '<!DOCTYPE html><html><body><h1>Hi</h1></body></html>'), true);
  assert.equal(isPreviewableWebCode('svg', '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>'), true);
  assert.equal(isPreviewableWebCode('python', 'print("hello world")'), false);
  assert.equal(isPreviewableWebCode('html', '<div></div>'), false);
});

test('buildPreviewDocument preserves full HTML and wraps snippets and SVG cleanly', () => {
  const full = '<!DOCTYPE html><html><head><title>App</title></head><body><h1>Hello</h1></body></html>';
  const outFull = buildPreviewDocument('html', full);
  assert.ok(outFull.includes('name="viewport"'));
  assert.ok(outFull.includes('<h1>Hello</h1>'));

  const snippet = '<section style="padding:24px"><h1>Portfolio</h1><p>Welcome</p></section>';
  const outSnippet = buildPreviewDocument('html', snippet);
  assert.ok(outSnippet.startsWith('<!doctype html>'));
  assert.ok(outSnippet.includes(snippet));

  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100"/></svg>';
  const outSvg = buildPreviewDocument('svg', svg);
  assert.ok(outSvg.includes('display: flex'));
  assert.ok(outSvg.includes(svg));
});
