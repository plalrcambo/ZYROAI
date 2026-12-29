import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCalloutTone,
  isPraiseMessage,
  isPronunciationOrEnglishLesson,
  isSafePublicHttpsUrl,
  shouldVerifyWebsites,
  stripUnwantedEmojis,
} from './textQuality';

test('isPraiseMessage detects Khmer and English praise accurately', () => {
  assert.equal(isPraiseMessage('ល្អណាស់ អរគុណបង'), true);
  assert.equal(isPraiseMessage('Awesome, great job!'), true);
  assert.equal(isPraiseMessage('ពន្យល់មេរៀនរស្មីសំយោគ'), false);
  assert.equal(isPraiseMessage('Goodbye អានជាខ្មែរម៉េច?'), false);
  assert.equal(isPraiseMessage('Goodbye, Hello, Thank you ដាក់សូរសព្ទខ្មែរឲ្យស្រួលអាន'), false);
});

test('stripUnwantedEmojis removes emojis unless user praised the AI while preserving Khmer and math', () => {
  assert.equal(
    stripUnwantedEmojis('### 💡 ចំណាំ! 2x + 3 = 7 ✅\nសំខាន់! អង្គរវត្ត។ ⚠️', false),
    '### ចំណាំ! 2x + 3 = 7 \nសំខាន់! អង្គរវត្ត។ '
  );
  assert.equal(
    stripUnwantedEmojis('អរគុណច្រើន! 😊', true),
    'អរគុណច្រើន! 😊'
  );
  assert.equal(
    stripUnwantedEmojis('$$6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2$$', false),
    '$$6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2$$'
  );
});

test('isPronunciationOrEnglishLesson triggers deeper reasoning for phonetics and translation', () => {
  assert.equal(isPronunciationOrEnglishLesson('Goodbye ដាក់សូរសព្ទខ្មែរឲ្យស្រួលអាន'), true);
  assert.equal(isPronunciationOrEnglishLesson('How to pronounce Thank you in Khmer'), true);
  assert.equal(isPronunciationOrEnglishLesson('បកប្រែអត្ថបទនេះ'), true);
  assert.equal(isPronunciationOrEnglishLesson('2 + 2 = ?'), false);
});

test('shouldVerifyWebsites detects website research queries outside Canvas', () => {
  assert.equal(shouldVerifyWebsites('ជួយស្រាវជ្រាវរកវេបសាយ Top up នៅប្រទេសកម្ពុជា', false), true);
  assert.equal(shouldVerifyWebsites('Find the best Cambodia banking websites with links', false), true);
  assert.equal(shouldVerifyWebsites('បង្កើតវេបសាយហាងកាហ្វេ', true), false);
  assert.equal(shouldVerifyWebsites('សួស្តី', false), false);
});

test('isSafePublicHttpsUrl allows public HTTPS hosts and blocks local/private/insecure URLs', () => {
  assert.equal(isSafePublicHttpsUrl('https://www.codashop.com/en-kh'), true);
  assert.equal(isSafePublicHttpsUrl('https://www.ababank.com/'), true);
  assert.equal(isSafePublicHttpsUrl('http://example.com'), false);
  assert.equal(isSafePublicHttpsUrl('https://localhost:3000'), false);
  assert.equal(isSafePublicHttpsUrl('https://127.0.0.1/test'), false);
  assert.equal(isSafePublicHttpsUrl('https://192.168.1.1/admin'), false);
  assert.equal(isSafePublicHttpsUrl('https://[::1]/'), false);
  assert.equal(isSafePublicHttpsUrl('javascript:alert(1)'), false);
});

test('detectCalloutTone classifies real Khmer punctuation and semantic badge markers', () => {
  assert.equal(detectCalloutTone('[!CRITICAL] SQL injection risk in query builder'), 'critical');
  assert.equal(detectCalloutTone('[គ្រោះថ្នាក់] កុំបញ្ចូលទិន្នន័យដោយផ្ទាល់។'), 'critical');
  assert.equal(detectCalloutTone('ព្រមាន! កុំចែករំលែកពាក្យសម្ងាត់។'), 'warning');
  assert.equal(detectCalloutTone('សំខាន់! ពិនិត្យតំណភ្ជាប់ផ្លូវការ។'), 'warning');
  assert.equal(detectCalloutTone('[!SAFE] Parameterized query protects your database'), 'safe');
  assert.equal(detectCalloutTone('[ការពារ] បើក HTTPS និង CSP headers។'), 'safe');
  assert.equal(detectCalloutTone('ចំណាំ៖ នេះជាព័ត៌មានយោង។'), 'info');
  assert.equal(detectCalloutTone('គន្លឹះ៖ ហាត់អានឱ្យយឺតៗ។'), 'tip');
  assert.equal(detectCalloutTone('ប្រយោគធម្មតា។'), null);
});
