import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatRecordingDuration,
  isAllowedAudioMimeType,
  normalizeAudioMimeType,
} from './audioHelper.ts';

test('normalizeAudioMimeType strips codec suffixes and lowercases', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('AUDIO/MP4; codecs="mp4a.40.2"'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType(''), 'audio/webm');
});

test('isAllowedAudioMimeType validates supported audio types only', () => {
  assert.equal(isAllowedAudioMimeType('audio/webm;codecs=opus'), true);
  assert.equal(isAllowedAudioMimeType('audio/wav'), true);
  assert.equal(isAllowedAudioMimeType('video/mp4'), false);
  assert.equal(isAllowedAudioMimeType('application/pdf'), false);
});

test('formatRecordingDuration formats seconds as mm:ss', () => {
  assert.equal(formatRecordingDuration(0), '0:00');
  assert.equal(formatRecordingDuration(9), '0:09');
  assert.equal(formatRecordingDuration(65), '1:05');
  assert.equal(formatRecordingDuration(-4), '0:00');
});
