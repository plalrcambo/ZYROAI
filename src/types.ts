export type ResearchMode = 'fast' | 'deep';
export type AssistantMode =
  | 'auto'
  | 'fast'
  | 'deep'
  | 'security'
  | 'code'
  | 'writing'
  | 'quiz'
  | 'translate'
  | 'data';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint?: string;
}

export interface GroundedSource {
  url: string;
  title: string;
  domain: string;
}

export interface LessonImage {
  url: string;
  thumbUrl: string;
  title: string;
  sourceUrl?: string;
  credit?: string;
  isGenerated?: boolean;
}

export interface ResearchTraceItem {
  id: string;
  kind: 'thinking' | 'search' | 'url' | 'verify';
  label: string;
  detail?: string;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  base64: string;
  sizeBytes: number;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachment?: {
    name: string;
    mimeType: string;
    sizeBytes: number;
    previewUrl?: string;
  };
  sources?: GroundedSource[];
  images?: LessonImage[];
  trace?: ResearchTraceItem[];
  mode?: ResearchMode;
  assistantMode?: AssistantMode;
  isCanvas?: boolean;
  canvasHtml?: string;
  error?: string;
  createdAt: string;
}

export interface RememberedQuestion {
  id: string;
  conversationId: string;
  question: string;
  askedAt: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  mode: ResearchMode;
  assistantMode?: AssistantMode;
  lastInteractionId?: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

// Keep legacy types for existing utility tests compatibility
export type SubjectKey =
  | 'auto'
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'history'
  | 'literature'
  | 'computer_science'
  | 'economics';

export type EducationLevel = 'lower_secondary' | 'high_school' | 'university';

export interface ParsedSolution {
  finalAnswer: string;
  stepsMarkdown: string;
  verification: string;
  keyTakeaways: string;
  commonPitfalls: string;
  rawMarkdown: string;
  hasStructuredSections: boolean;
}

export interface FollowUpMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: GroundedSource[];
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonRecord {
  id: string;
  title: string;
  question: string;
  subject: SubjectKey;
  level: EducationLevel;
  mode: 'standard' | 'deep';
  attachmentName?: string;
  attachmentMimeType?: string;
  referenceUrls: string[];
  rawMarkdown: string;
  sources: GroundedSource[];
  trace: ResearchTraceItem[];
  followUps: FollowUpMessage[];
  quiz?: QuizQuestion[];
  bookmarked: boolean;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

const KHMER_MONTHS = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
];

export function formatKhmerDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return `${date.getDate()} ${KHMER_MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
