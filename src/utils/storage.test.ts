import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStoredLessons,
  upsertLesson,
  toggleLessonBookmark,
  deleteLessonById,
  filterLessons,
} from './storage';
import type { LessonRecord } from '../types';

function makeLesson(overrides: Partial<LessonRecord> = {}): LessonRecord {
  return {
    id: 'l-1',
    title: 'សមីការដឺក្រេទី ២',
    question: 'ដោះស្រាយ x^2 - 4 = 0',
    subject: 'math',
    level: 'high_school',
    mode: 'deep',
    referenceUrls: [],
    rawMarkdown: '## ចម្លើយសង្ខេប\nx = ±2',
    sources: [],
    trace: [],
    followUps: [],
    bookmarked: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

test('parseStoredLessons gracefully handles corrupted JSON', () => {
  assert.deepEqual(parseStoredLessons('{bad json'), []);
  assert.deepEqual(parseStoredLessons(null), []);
  assert.deepEqual(parseStoredLessons(JSON.stringify([{ broken: true }])), []);
});

test('upsertLesson places updated lesson at top without duplicates', () => {
  const first = makeLesson({ id: 'a', title: 'A' });
  const second = makeLesson({ id: 'b', title: 'B' });
  const updatedA = makeLesson({ id: 'a', title: 'A updated' });

  const result = upsertLesson([first, second], updatedA);
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 'a');
  assert.equal(result[0].title, 'A updated');
  assert.equal(result[1].id, 'b');
});

test('toggleLessonBookmark and deleteLessonById mutate immutably', () => {
  const list = [makeLesson({ id: 'a', bookmarked: false }), makeLesson({ id: 'b', bookmarked: true })];
  const toggled = toggleLessonBookmark(list, 'a');
  assert.equal(toggled[0].bookmarked, true);
  assert.equal(list[0].bookmarked, false);

  const deleted = deleteLessonById(toggled, 'b');
  assert.equal(deleted.length, 1);
  assert.equal(deleted[0].id, 'a');
});

test('filterLessons filters by subject, bookmark status, and search query', () => {
  const items = [
    makeLesson({ id: '1', subject: 'math', title: 'អាំងតេក្រាលកំណត់', question: '∫ x dx', bookmarked: true }),
    makeLesson({ id: '2', subject: 'physics', title: 'ច្បាប់ញូតុនទី ២', question: 'F = ma', bookmarked: false }),
    makeLesson({ id: '3', subject: 'history', title: 'បារាយណ៍អង្គរ', question: 'ប្រព័ន្ធធារាសាស្ត្រអង្គរ', bookmarked: true }),
  ];

  assert.equal(filterLessons(items, { query: '', subject: 'all', onlyBookmarked: true }).length, 2);
  assert.equal(filterLessons(items, { query: '', subject: 'physics', onlyBookmarked: false }).length, 1);
  assert.equal(filterLessons(items, { query: 'អង្គរ', subject: 'all', onlyBookmarked: true })[0].id, '3');
});
