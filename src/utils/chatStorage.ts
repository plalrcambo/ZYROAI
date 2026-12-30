import type { ChatConversation, ResearchMode } from '../types';

export const CHAT_STORAGE_KEY = 'panyasiksa_chats_v2';
const MAX_CONVERSATIONS = 50;

export function getChatStorageKey(userId?: string | null): string | null {
  if (!userId || typeof userId !== 'string') return null;
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!safeId) return null;
  return `${CHAT_STORAGE_KEY}_${safeId}`;
}

export function createEmptyConversation(mode: ResearchMode = 'deep'): ChatConversation {
  const now = new Date().toISOString();
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Chat',
    messages: [],
    mode,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildConversationTitle(firstMessage: string, attachmentName?: string): string {
  const clean = (firstMessage ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return attachmentName ? `File ${attachmentName}` : 'New Chat';
  }
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
}

export function parseStoredConversations(rawJson: string | null): ChatConversation[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatConversation =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.messages)
    );
  } catch {
    return [];
  }
}

export function loadConversationsFromStorage(userId?: string | null): ChatConversation[] {
  const key = getChatStorageKey(userId);
  if (!key) return [];
  try {
    return parseStoredConversations(window.localStorage.getItem(key));
  } catch {
    return [];
  }
}

export function saveConversationsToStorage(
  conversations: ChatConversation[],
  userId?: string | null
): void {
  const key = getChatStorageKey(userId);
  if (!key) return;
  try {
    const nonEmpty = conversations.filter((c) => c.messages.length > 0).slice(0, MAX_CONVERSATIONS);
    window.localStorage.setItem(key, JSON.stringify(nonEmpty));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function upsertConversation(
  conversations: ChatConversation[],
  target: ChatConversation
): ChatConversation[] {
  const rest = conversations.filter((item) => item.id !== target.id);
  return [target, ...rest].slice(0, MAX_CONVERSATIONS);
}

export function deleteConversationById(
  conversations: ChatConversation[],
  id: string
): ChatConversation[] {
  return conversations.filter((item) => item.id !== id);
}

export function filterConversations(
  conversations: ChatConversation[],
  query: string
): ChatConversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return conversations;
  return conversations.filter((conv) => {
    if (conv.title.toLowerCase().includes(q)) return true;
    return conv.messages.some((m) => m.content.toLowerCase().includes(q));
  });
}
