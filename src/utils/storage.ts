import type { LessonRecord, SubjectKey } from '../types';

export const HISTORY_STORAGE_KEY = 'panyasiksa_lessons_v1';
const MAX_HISTORY_ITEMS = 60;

export function parseStoredLessons(rawJson: string | null): LessonRecord[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LessonRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.question === 'string' &&
        typeof item.rawMarkdown === 'string'
    );
  } catch {
    return [];
  }
}

export function loadLessonsFromStorage(fallbackSamples: LessonRecord[]): LessonRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      return fallbackSamples;
    }
    const stored = parseStoredLessons(raw);
    return stored.length > 0 ? stored : fallbackSamples;
  } catch {
    return fallbackSamples;
  }
}

export function saveLessonsToStorage(lessons: LessonRecord[]): void {
  try {
    const trimmed = lessons.slice(0, MAX_HISTORY_ITEMS);
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertLesson(lessons: LessonRecord[], record: LessonRecord): LessonRecord[] {
  const withoutCurrent = lessons.filter((item) => item.id !== record.id);
  return [record, ...withoutCurrent].slice(0, MAX_HISTORY_ITEMS);
}

export function toggleLessonBookmark(lessons: LessonRecord[], id: string): LessonRecord[] {
  return lessons.map((item) =>
    item.id === id
      ? {
          ...item,
          bookmarked: !item.bookmarked,
          updatedAt: new Date().toISOString(),
        }
      : item
  );
}

export function deleteLessonById(lessons: LessonRecord[], id: string): LessonRecord[] {
  return lessons.filter((item) => item.id !== id);
}

export function filterLessons(
  lessons: LessonRecord[],
  options: {
    query: string;
    subject: SubjectKey | 'all';
    onlyBookmarked: boolean;
  }
): LessonRecord[] {
  const q = options.query.trim().toLowerCase();
  return lessons.filter((lesson) => {
    if (options.onlyBookmarked && !lesson.bookmarked) return false;
    if (options.subject !== 'all' && lesson.subject !== options.subject) return false;
    if (!q) return true;
    const haystack = `${lesson.title} ${lesson.question} ${lesson.rawMarkdown}`.toLowerCase();
    return haystack.includes(q);
  });
}
