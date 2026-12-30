import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConversationTitle,
  deleteConversationById,
  filterConversations,
  parseStoredConversations,
  upsertConversation,
} from './chatStorage';
import type { ChatConversation } from '../types';

function makeConv(overrides: Partial<ChatConversation> = {}): ChatConversation {
  return {
    id: 'c-1',
    title: 'សំណួរទី ១',
    messages: [
      {
        id: 'm-1',
        role: 'user',
        content: 'សួស្តី',
        createdAt: '2026-12-27T00:00:00.000Z',
      },
    ],
    mode: 'deep',
    createdAt: '2026-12-27T00:00:00.000Z',
    updatedAt: '2026-12-27T00:00:00.000Z',
    ...overrides,
  };
}

test('buildConversationTitle truncates long titles cleanly and handles attachments', () => {
  assert.equal(buildConversationTitle('  សួរអំពីគណិតវិទ្យា  '), 'សួរអំពីគណិតវិទ្យា');
  assert.equal(buildConversationTitle('', 'homework.jpg'), 'File homework.jpg');
  const long = 'ក'.repeat(60);
  const built = buildConversationTitle(long);
  assert.equal(built.endsWith('…'), true);
  assert.equal(built.length, 49);
});

test('parseStoredConversations handles malformed JSON safely', () => {
  assert.deepEqual(parseStoredConversations('{broken'), []);
  assert.deepEqual(parseStoredConversations(null), []);
  assert.deepEqual(parseStoredConversations(JSON.stringify([{ id: 'x' }])), []);
});

test('upsert, delete, and filter conversations work immutably', () => {
  const c1 = makeConv({ id: 'c1', title: 'អាំងតេក្រាល', messages: [{ id: '1', role: 'user', content: '∫ x dx', createdAt: '' }] });
  const c2 = makeConv({ id: 'c2', title: 'Python code', messages: [{ id: '2', role: 'user', content: 'write prime checker', createdAt: '' }] });

  const list = upsertConversation([c1], c2);
  assert.equal(list[0].id, 'c2');
  assert.equal(filterConversations(list, 'prime').length, 1);
  assert.equal(filterConversations(list, 'អាំងតេក្រាល')[0].id, 'c1');

  const removed = deleteConversationById(list, 'c2');
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, 'c1');
});

test('getChatStorageKey isolates histories per authenticated user and rejects empty IDs', async () => {
  const { getChatStorageKey } = await import('./chatStorage');
  assert.equal(getChatStorageKey(null), null);
  assert.equal(getChatStorageKey(''), null);
  assert.notEqual(getChatStorageKey('uid_user_a'), getChatStorageKey('uid_user_b'));
  assert.equal(getChatStorageKey('uid-123_abc'), 'panyasiksa_chats_v2_uid-123_abc');
});
