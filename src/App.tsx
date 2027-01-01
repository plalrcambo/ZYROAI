import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type {
  AssistantMode,
  ChatAttachment,
  ChatConversation,
  ChatMessage,
  GroundedSource,
  LessonImage,
  ResearchMode,
  ResearchTraceItem,
} from './types';
import {
  buildConversationTitle,
  createEmptyConversation,
  deleteConversationById,
  loadConversationsFromStorage,
  saveConversationsToStorage,
  upsertConversation,
} from './utils/chatStorage';
import { resolveEffectiveRequestMode } from './utils/chatMemory';
import { isPraiseMessage } from './utils/textQuality';
import { canUseAssistantMode } from './utils/plans';
import zyroIcon from './assets/images/zyroai_site_icon_1798559063728.jpg';
import { ZyroLogo } from './components/ZyroLogo';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatMessageItem } from './components/ChatMessageItem';
import { ChatComposer, type TextReferenceAttachment } from './components/ChatComposer';
import { WelcomeIntro } from './components/WelcomeIntro';
import { AuthModal, type AuthenticatedUser } from './components/AuthModal';
import { readStoredUiLang, writeStoredUiLang, type UiLang } from './utils/i18n';
import { ProUpgradeModal } from './components/ProUpgradeModal';

const LEGACY_SESSION_TOKEN_KEY = 'zyroai_session_token';
const REMEMBERED_EMAILS_KEY = 'zyroai_remembered_emails';
const LAST_VIEW_KEY = 'zyroai_last_view';

function readLegacySessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_SESSION_TOKEN_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

function clearLegacySessionToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage errors in strict private mode
  }
}

function readRememberedEmails(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REMEMBERED_EMAILS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === 'string' && v.includes('@'))
      .map((v) => v.trim().toLowerCase())
      .slice(0, 6);
  } catch {
    return [];
  }
}

function addRememberedEmail(email: string): string[] {
  const normalized = email.trim().toLowerCase();
  const next = [normalized, ...readRememberedEmails().filter((em) => em !== normalized)].slice(0, 6);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(REMEMBERED_EMAILS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

function readLastView(): 'chat' | 'home' {
  if (typeof window === 'undefined') return 'chat';
  try {
    const raw = window.localStorage.getItem(LAST_VIEW_KEY);
    return raw === 'home' ? 'home' : 'chat';
  } catch {
    return 'chat';
  }
}

function writeLastView(view: 'chat' | 'home'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_VIEW_KEY, view);
  } catch {
    // Ignore storage errors
  }
}

const QUICK_PROMPTS = [
  'Write a clean TypeScript debounce hook with unit tests',
  'Audit my website code or PDF and harden its security',
  'Create an interactive quiz and flashcards about photosynthesis',
  'Translate "Nice to meet you" to Khmer with IPA and reading guide',
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  // Session token stays strictly in React memory; persistence lives in server HttpOnly cookie
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<AuthenticatedUser[]>([]);
  const [rememberedEmails, setRememberedEmails] = useState<string[]>(() => readRememberedEmails());

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (new URLSearchParams(window.location.search).has('autostart')) return false;
    return readLastView() === 'home';
  });
  const [pendingEntryMode, setPendingEntryMode] = useState<AssistantMode | null>(null);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [draft, setDraft] = useState('');
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('auto');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [textRef, setTextRef] = useState<TextReferenceAttachment | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  const [serverUser, setServerUser] = useState<AuthenticatedUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [uiLang, setUiLang] = useState<UiLang>(() => readStoredUiLang());

  useEffect(() => {
    writeStoredUiLang(uiLang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = uiLang;
    }
  }, [uiLang]);

  // Restore saved session automatically from HttpOnly cookie (plus one-time migration of legacy token)
  useEffect(() => {
    let cancelled = false;
    const legacyToken = readLegacySessionToken();
    const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
    if (legacyToken) {
      headers.Authorization = `Bearer ${legacyToken}`;
    }

    fetch('/api/me', {
      credentials: 'include',
      headers,
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          user?: AuthenticatedUser;
          savedAccounts?: AuthenticatedUser[];
        };
        if (cancelled) return;
        if (Array.isArray(data.savedAccounts)) {
          setSavedAccounts(data.savedAccounts);
        }
        if (res.ok && data.user) {
          setServerUser(data.user);
          setRememberedEmails(addRememberedEmail(data.user.email));
          if (legacyToken) {
            clearLegacySessionToken();
          }
        } else {
          setServerUser(null);
          if (legacyToken && res.status === 401) {
            clearLegacySessionToken();
          }
        }
      })
      .catch(() => {
        // Keep current state on transient network error
      })
      .finally(() => {
        if (!cancelled) {
          setAuthReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = serverUser;
  const isPro = Boolean(currentUser?.isPro);

  // Never leave a non-Pro account stuck in 'deep' (Pro) mode
  useEffect(() => {
    if (!isPro && assistantMode === 'deep') {
      setAssistantMode('auto');
    }
  }, [isPro, assistantMode]);

  useEffect(() => {
    document.documentElement.dataset.khmerFont = 'google-sans';
    try {
      window.localStorage.setItem('zyroai_khmer_font', 'google-sans');
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentUrl;
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  const currentUserId = currentUser?.id ?? null;

  // Load ONLY the authenticated user's conversations; wipe immediately when signed out
  useEffect(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    if (!currentUserId) {
      setConversations([]);
      setActiveId(null);
      setLoadedUid(null);
      setDraft('');
      setAttachment(null);
      setTextRef(null);
      setComposerError(null);
      setMobileDrawerOpen(false);
      return;
    }
    const userConvs = loadConversationsFromStorage(currentUserId);
    setConversations(userConvs);
    setActiveId(userConvs[0]?.id ?? null);
    setLoadedUid(currentUserId);
  }, [currentUserId]);

  useEffect(() => {
    if (isStreaming || !currentUserId || loadedUid !== currentUserId) return;
    saveConversationsToStorage(conversations, currentUserId);
  }, [conversations, isStreaming, currentUserId, loadedUid]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages ?? [];
  const lastMessageContentLength = messages[messages.length - 1]?.content.length ?? 0;

  useEffect(() => {
    if (messages.length === 0) return;
    const rafId = window.requestAnimationFrame(() => {
      bottomAnchorRef.current?.scrollIntoView({
        behavior: isStreaming ? 'auto' : 'smooth',
        block: 'end',
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [messages.length, lastMessageContentLength, isStreaming]);

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setComposerError(null);
    setDraft('');
    setAttachment(null);
    setTextRef(null);
    setActiveId(null);
  };

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSelectChat = (id: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setComposerError(null);
    setActiveId(id);
    const found = conversations.find((c) => c.id === id);
    if (found) {
      const nextMode = found.assistantMode ?? found.mode ?? 'auto';
      setAssistantMode(canUseAssistantMode(nextMode, isPro) ? nextMode : 'auto');
    }
  };

  const handleDeleteChat = (id: string) => {
    setConversations((prev) => deleteConversationById(prev, id));
    if (activeId === id) {
      setActiveId(null);
    }
  };

  const handleAssistantModeChange = (nextMode: AssistantMode) => {
    if (!canUseAssistantMode(nextMode, isPro)) {
      setProModalOpen(true);
      return;
    }
    setAssistantMode(nextMode);
  };

  const runChatStream = async (
    targetConversation: ChatConversation,
    historyMessages: ChatMessage[],
    selectedAssistantMode: AssistantMode,
    activeAttachment?: ChatAttachment | null,
    extraPromptSuffix?: string
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = `ast-${Date.now()}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      sources: [],
      images: [],
      trace: [],
      mode: targetConversation.mode,
      assistantMode: selectedAssistantMode,
      isCanvas: false,
      createdAt: new Date().toISOString(),
    };

    const withPlaceholder: ChatConversation = {
      ...targetConversation,
      messages: [...historyMessages, assistantPlaceholder],
      updatedAt: new Date().toISOString(),
    };

    setConversations((prev) => upsertConversation(prev, withPlaceholder));
    setActiveId(withPlaceholder.id);
    setIsStreaming(true);

    const updateAssistant = (updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === withPlaceholder.id
            ? {
                ...conv,
                messages: conv.messages.map((m) => (m.id === assistantId ? updater(m) : m)),
                updatedAt: new Date().toISOString(),
              }
            : conv
        )
      );
    };

    const apiMessages = historyMessages.map((m, idx) => ({
      role: m.role,
      content:
        idx === historyMessages.length - 1 && extraPromptSuffix
          ? `${m.content}\n\n${extraPromptSuffix}`.trim()
          : m.content,
    }));

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      const response = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'include',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode: targetConversation.mode,
          assistantMode: selectedAssistantMode,
          previousInteractionId: targetConversation.lastInteractionId || undefined,
          messages: apiMessages,
          attachment: activeAttachment
            ? {
                name: activeAttachment.name,
                mimeType: activeAttachment.mimeType,
                base64: activeAttachment.base64,
                sizeBytes: activeAttachment.sizeBytes,
              }
            : undefined,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/event-stream')) {
        const errPayload = await response.json().catch(() => ({}));
        if (response.status === 403 && errPayload?.code === 'pro_required') {
          setAssistantMode('auto');
          setProModalOpen(true);
        }
        throw new Error(errPayload.error || 'Could not connect to ZYROAI. Please try again.');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Could not read the live response stream.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let pendingDelta = '';
      let deltaRafId: number | null = null;

      const flushPendingDelta = () => {
        if (deltaRafId !== null) {
          window.cancelAnimationFrame(deltaRafId);
          deltaRafId = null;
        }
        if (!pendingDelta) return;
        const chunkToAppend = pendingDelta;
        pendingDelta = '';
        updateAssistant((m) => ({ ...m, content: m.content + chunkToAppend }));
      };

      const scheduleDeltaFlush = () => {
        if (deltaRafId !== null) return;
        deltaRafId = window.requestAnimationFrame(() => {
          deltaRafId = null;
          if (!pendingDelta) return;
          const chunkToAppend = pendingDelta;
          pendingDelta = '';
          updateAssistant((m) => ({ ...m, content: m.content + chunkToAppend }));
        });
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() ?? '';

          for (const chunk of chunks) {
            const lines = chunk.split('\n');
            let eventName = 'message';
            let dataLine = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) continue;

            let payload: Record<string, unknown>;
            try {
              payload = JSON.parse(dataLine);
            } catch {
              continue;
            }

            if (eventName === 'mode') {
              const resolvedMode: ResearchMode = payload.mode === 'deep' ? 'deep' : 'fast';
              updateAssistant((m) => ({
                ...m,
                mode: resolvedMode,
                isCanvas: false,
              }));
            } else if (eventName === 'delta' && typeof payload.text === 'string') {
              pendingDelta += payload.text;
              scheduleDeltaFlush();
            } else if (eventName === 'trace' && typeof payload.label === 'string') {
              const step = payload as unknown as ResearchTraceItem;
              updateAssistant((m) => {
                const list = m.trace ?? [];
                if (list.some((t) => t.id === step.id)) return m;
                return { ...m, trace: [...list, step] };
              });
            } else if (eventName === 'sources' && Array.isArray(payload.sources)) {
              const nextSources = payload.sources as GroundedSource[];
              updateAssistant((m) => ({ ...m, sources: nextSources }));
            } else if (eventName === 'images' && Array.isArray(payload.images)) {
              const nextImages = payload.images as LessonImage[];
              updateAssistant((m) => ({ ...m, images: nextImages }));
            } else if (eventName === 'done') {
              flushPendingDelta();
              const finalContent = typeof payload.content === 'string' ? payload.content : undefined;
              const finalInteractionId =
                typeof payload.interactionId === 'string' && payload.interactionId.trim()
                  ? payload.interactionId.trim()
                  : undefined;
              const finalSources = Array.isArray(payload.sources)
                ? (payload.sources as GroundedSource[])
                : undefined;
              const finalImages = Array.isArray(payload.images)
                ? (payload.images as LessonImage[])
                : undefined;
              setConversations((prev) =>
                prev.map((conv) =>
                  conv.id === withPlaceholder.id
                    ? {
                        ...conv,
                        lastInteractionId: finalInteractionId ?? conv.lastInteractionId,
                        messages: conv.messages.map((m) =>
                          m.id === assistantId
                            ? {
                                ...m,
                                content:
                                  finalContent && finalContent.length > 0 ? finalContent : m.content,
                                isCanvas: false,
                                sources: finalSources ?? m.sources,
                                images: finalImages && finalImages.length > 0 ? finalImages : m.images,
                              }
                            : m
                        ),
                        updatedAt: new Date().toISOString(),
                      }
                    : conv
                )
              );
            } else if (eventName === 'error' && typeof payload.message === 'string') {
              flushPendingDelta();
              const message = payload.message;
              updateAssistant((m) => ({ ...m, error: message }));
            }
          }
        }
      } finally {
        flushPendingDelta();
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const errMsg = err instanceof Error ? err.message : 'An unexpected error occurred while replying.';
      updateAssistant((m) => ({ ...m, error: errMsg }));
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSend = (overrideText?: string) => {
    const text = (overrideText ?? draft).trim();
    const currentAttachment = overrideText ? null : attachment;
    const currentTextRef = overrideText ? null : textRef;

    if (!text && !currentAttachment && !currentTextRef) {
      setComposerError('Please enter a message or attach a file first.');
      return;
    }

    if (!canUseAssistantMode(assistantMode, isPro)) {
      setAssistantMode('auto');
      setProModalOpen(true);
      return;
    }

    setComposerError(null);
    const now = new Date().toISOString();
    const resolved = resolveEffectiveRequestMode(assistantMode, text);
    const baseConv = activeConversation ?? createEmptyConversation(resolved.mode);
    const displayUserText =
      text || (currentTextRef ? `Create from file ${currentTextRef.name}` : '');
    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: displayUserText,
      attachment: currentAttachment
        ? {
            name: currentAttachment.name,
            mimeType: currentAttachment.mimeType,
            sizeBytes: currentAttachment.sizeBytes,
            previewUrl: currentAttachment.previewUrl,
          }
        : currentTextRef
          ? {
              name: currentTextRef.name,
              mimeType: 'text/plain',
              sizeBytes: currentTextRef.sizeBytes,
            }
          : undefined,
      createdAt: now,
    };

    const nextConv: ChatConversation = {
      ...baseConv,
      mode: resolved.mode,
      assistantMode,
      title:
        baseConv.messages.length === 0
          ? buildConversationTitle(displayUserText, currentAttachment?.name ?? currentTextRef?.name)
          : baseConv.title,
      updatedAt: now,
    };

    const extraPrompt = currentTextRef
      ? `Reference file (${currentTextRef.name}):\n\`\`\`\n${currentTextRef.content.slice(0, 18000)}\n\`\`\``
      : undefined;

    setDraft('');
    setAttachment(null);
    setTextRef(null);
    void runChatStream(
      nextConv,
      [...baseConv.messages, userMessage],
      assistantMode,
      currentAttachment,
      extraPrompt
    );
  };

  const handleEditResend = (messageId: string, newText: string) => {
    if (!activeConversation) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    const editedUserMsg: ChatMessage = {
      ...activeConversation.messages[idx],
      content: newText,
      createdAt: new Date().toISOString(),
    };
    const truncated = [...activeConversation.messages.slice(0, idx), editedUserMsg];
    const safeMode: AssistantMode = canUseAssistantMode(assistantMode, isPro) ? assistantMode : 'auto';
    if (safeMode !== assistantMode) {
      setProModalOpen(true);
      return;
    }
    const resolved = resolveEffectiveRequestMode(safeMode, newText);
    const nextConv: ChatConversation = {
      ...activeConversation,
      mode: resolved.mode,
      assistantMode: safeMode,
      lastInteractionId: undefined,
      title: idx === 0 ? buildConversationTitle(newText) : activeConversation.title,
    };
    void runChatStream(nextConv, truncated, safeMode, null);
  };

  const handleRegenerate = () => {
    if (!activeConversation || isStreaming) return;
    const safeMode: AssistantMode = canUseAssistantMode(assistantMode, isPro) ? assistantMode : 'auto';
    if (safeMode !== assistantMode) {
      setProModalOpen(true);
      return;
    }
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const cutIdx = msgs.length - 1 - lastUserIdx;
    const kept = msgs.slice(0, cutIdx + 1);
    const lastUserText = msgs[cutIdx]?.content ?? '';
    const resolved = resolveEffectiveRequestMode(safeMode, lastUserText);
    void runChatStream(
      { ...activeConversation, mode: resolved.mode, assistantMode: safeMode, lastInteractionId: undefined },
      kept,
      safeMode,
      null
    );
  };

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  const handleSignOut = () => {
    abortRef.current?.abort();
    const tokenToRevoke = sessionToken;
    clearLegacySessionToken();
    setSessionToken(null);
    setIsStreaming(false);
    setServerUser(null);
    setConversations([]);
    setActiveId(null);
    setLoadedUid(null);
    setDraft('');
    setAttachment(null);
    setTextRef(null);
    setComposerError(null);
    setMobileDrawerOpen(false);
    setPendingEntryMode(null);
    writeLastView('home');
    setShowIntro(true);
    const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
    if (tokenToRevoke) {
      headers.Authorization = `Bearer ${tokenToRevoke}`;
    }
    void fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          savedAccounts?: AuthenticatedUser[];
        };
        if (Array.isArray(data.savedAccounts)) {
          setSavedAccounts(data.savedAccounts);
        }
      })
      .catch(() => {});
  };

  const handleClearAllChats = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setConversations([]);
    setActiveId(null);
    if (currentUserId) {
      saveConversationsToStorage([], currentUserId);
    }
  };

  const requestEnterChat = (targetMode: AssistantMode = 'auto') => {
    if (!currentUser) {
      setPendingEntryMode(targetMode);
      setAuthModalOpen(true);
      return;
    }
    if (!canUseAssistantMode(targetMode, isPro)) {
      setAssistantMode('auto');
      writeLastView('chat');
      setShowIntro(false);
      setProModalOpen(true);
      return;
    }
    setAssistantMode(targetMode);
    writeLastView('chat');
    setShowIntro(false);
  };

  const handleAuthenticated = (
    user: AuthenticatedUser,
    token: string,
    nextSavedAccounts?: AuthenticatedUser[]
  ) => {
    clearLegacySessionToken();
    setSessionToken(token);
    setServerUser(user);
    setRememberedEmails(addRememberedEmail(user.email));
    if (Array.isArray(nextSavedAccounts)) {
      setSavedAccounts(nextSavedAccounts);
    } else {
      setSavedAccounts((prev) => [user, ...prev.filter((a) => a.id !== user.id)]);
    }
    const userIsPro = Boolean(user.isPro);
    const targetMode = pendingEntryMode ?? 'auto';
    setAssistantMode(canUseAssistantMode(targetMode, userIsPro) ? targetMode : 'auto');
    setPendingEntryMode(null);
    // Always enter workspace immediately after sign in (fixes two-click login UX)
    writeLastView('chat');
    setShowIntro(false);
  };

  const handleSwitchAccount = async (userId: string) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    const response = await fetch('/api/auth/switch-account', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ userId }),
    });
    if (!response.ok) {
      throw new Error('Could not switch account.');
    }
    const data = (await response.json()) as {
      token: string;
      user: AuthenticatedUser;
      savedAccounts?: AuthenticatedUser[];
    };
    setConversations([]);
    setActiveId(null);
    setLoadedUid(null);
    setDraft('');
    setAttachment(null);
    setTextRef(null);
    setComposerError(null);
    handleAuthenticated(data.user, data.token, data.savedAccounts);
  };

  const handleRemoveSavedAccount = async (userId: string) => {
    const response = await fetch('/api/auth/remove-saved-account', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ userId }),
    });
    if (!response.ok) return;
    const data = (await response.json().catch(() => ({}))) as {
      user?: AuthenticatedUser | null;
      savedAccounts?: AuthenticatedUser[];
    };
    if (Array.isArray(data.savedAccounts)) {
      setSavedAccounts(data.savedAccounts);
    }
    if (currentUser?.id === userId) {
      abortRef.current?.abort();
      setIsStreaming(false);
      setSessionToken(null);
      setServerUser(data.user ?? null);
      setConversations([]);
      setActiveId(null);
      setLoadedUid(null);
      if (!data.user) {
        writeLastView('home');
        setShowIntro(true);
      }
    }
  };

  // Wait briefly for Firebase Auth persistence to restore the saved session (prevents false login flash)
  if (!authReady) {
    return (
      <div className="min-h-[100dvh] w-full bg-pastel-ambient flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-16 h-16 rounded-[20px] overflow-hidden shadow-[0_14px_32px_rgba(2,132,199,0.28)] ring-2 ring-white/95">
          <img
            src={zyroIcon}
            alt="ZYROAI"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.52] select-none"
          />
        </div>
        <p className="text-[0.88rem] font-semibold text-[#4B5563]">Loading ZYROAI…</p>
      </div>
    );
  }

  // Strict login gate: unauthenticated users ALWAYS stay on WelcomeIntro + AuthModal
  if (showIntro || !currentUser) {
    return (
      <>
        <WelcomeIntro
          lang={uiLang}
          onChangeLang={setUiLang}
          userEmail={currentUser?.email ?? null}
          onStartChat={() => requestEnterChat('auto')}
          onStartCode={() => requestEnterChat('code')}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenUpgrade={() => setProModalOpen(true)}
        />
        <AuthModal
          open={authModalOpen}
          lang={uiLang}
          activeUserId={currentUser?.id ?? null}
          savedAccounts={savedAccounts}
          rememberedEmails={rememberedEmails}
          onClose={() => {
            setPendingEntryMode(null);
            setAuthModalOpen(false);
          }}
          onAuthenticated={handleAuthenticated}
          onSwitchAccount={handleSwitchAccount}
          onRemoveSavedAccount={handleRemoveSavedAccount}
        />
        <ProUpgradeModal
          open={proModalOpen}
          lang={uiLang}
          onChangeLang={setUiLang}
          user={currentUser}
          token={sessionToken}
          onClose={() => setProModalOpen(false)}
          onRequireLogin={() => setAuthModalOpen(true)}
          onUserUpdated={setServerUser}
        />
      </>
    );
  }

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-white text-[#111827]">
      <ChatSidebar
        conversations={conversations}
        activeId={activeId}
        isDesktopOpen={desktopSidebarOpen}
        isMobileOpen={mobileDrawerOpen}
        user={currentUser}
        savedAccounts={savedAccounts}
        lang={uiLang}
        onChangeLang={setUiLang}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onCloseDesktop={() => setDesktopSidebarOpen(false)}
        onGoHome={() => {
          writeLastView('home');
          setShowIntro(true);
        }}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onClearAllChats={handleClearAllChats}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSwitchAccount={(userId) => void handleSwitchAccount(userId)}
        onRemoveSavedAccount={(userId) => void handleRemoveSavedAccount(userId)}
        onOpenUpgrade={() => setProModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full bg-pastel-ambient">
        {/* Clean minimal top bar — ONLY left menu button (right side completely empty) */}
        <header className="h-[58px] shrink-0 px-3 sm:px-5 flex items-center gap-3 border-b border-[#E5E7EB]/80 bg-white/95 lg:bg-white/85 lg:backdrop-blur-sm">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth >= 1024) {
                setDesktopSidebarOpen((prev) => !prev);
              } else {
                setMobileDrawerOpen((prev) => !prev);
              }
            }}
            aria-label="Open menu"
            className="w-10 h-10 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#0F172A] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setShowIntro(true)}
            aria-label="ZYROAI Home"
            className={`flex items-center shrink-0 cursor-pointer ${
              desktopSidebarOpen ? 'lg:hidden' : ''
            }`}
          >
            <ZyroLogo size="sm" />
          </button>
        </header>

        {/* Main Chat Area */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden chat-scroll">
          {messages.length === 0 ? (
            <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-10">
              <div className="w-full max-w-[760px] space-y-6">
                <div className="text-center space-y-2.5">
                  <div className="flex justify-center">
                    <div className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-[20px] sm:rounded-[22px] overflow-hidden shadow-[0_14px_32px_rgba(2,132,199,0.28)] ring-2 ring-white/95">
                      <img
                        src={zyroIcon}
                        alt="ZYROAI"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover scale-[1.52] select-none"
                      />
                    </div>
                  </div>
                  <h1 className="text-[clamp(1.75rem,3.6vw,2.6rem)] font-extrabold leading-[1.2] tracking-[-0.03em] gradient-text-orange-red [text-wrap:balance]">
                    Hi! How can ZYROAI help today?
                  </h1>
                  <p className="text-[0.95rem] text-[#4B5563] leading-[1.6] max-w-xl mx-auto [text-wrap:balance]">
                    Ask in any language — English, Khmer, or beyond. Paste screenshots with Ctrl+V or speak by voice.
                  </p>
                </div>

                <ChatComposer
                  value={draft}
                  assistantMode={assistantMode}
                  attachment={attachment}
                  textRef={textRef}
                  error={composerError}
                  isStreaming={isStreaming}
                  isPro={isPro}
                  idToken={sessionToken}
                  menuPlacement="down"
                  onChange={setDraft}
                  onAssistantModeChange={handleAssistantModeChange}
                  onRequireUpgrade={() => setProModalOpen(true)}
                  onAttachmentChange={setAttachment}
                  onTextRefChange={setTextRef}
                  onErrorChange={setComposerError}
                  onSend={handleSend}
                  onStop={handleStopStreaming}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="btn-hd-soft text-left px-4 py-3 text-[0.86rem] leading-[1.55] rounded-2xl cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[820px] min-w-0 mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
              {messages.map((msg, idx) => {
                const prevUser =
                  msg.role === 'assistant' && idx > 0 && messages[idx - 1]?.role === 'user'
                    ? messages[idx - 1].content
                    : '';
                return (
                  <ChatMessageItem
                    key={msg.id}
                    message={msg}
                    isLastAssistant={msg.id === lastAssistantId}
                    isStreaming={isStreaming}
                    allowPraiseEmoji={isPraiseMessage(prevUser)}
                    prevUserText={prevUser}
                    onEditResend={handleEditResend}
                    onRegenerate={handleRegenerate}
                    onQuickFollowUp={(prompt) => handleSend(prompt)}
                  />
                );
              })}
              <div ref={bottomAnchorRef} />
            </div>
          )}
        </main>

        {/* Bottom sticky composer when chatting */}
        {messages.length > 0 && (
          <div className="shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent pt-1 pb-2 sm:pb-3 px-2.5 sm:px-6">
            <div className="max-w-[760px] mx-auto space-y-1">
              <ChatComposer
                value={draft}
                assistantMode={assistantMode}
                attachment={attachment}
                textRef={textRef}
                error={composerError}
                isStreaming={isStreaming}
                isPro={isPro}
                idToken={sessionToken}
                onChange={setDraft}
                onAssistantModeChange={handleAssistantModeChange}
                onRequireUpgrade={() => setProModalOpen(true)}
                onAttachmentChange={setAttachment}
                onTextRefChange={setTextRef}
                onErrorChange={setComposerError}
                onSend={handleSend}
                onStop={handleStopStreaming}
              />
              <p className="text-center text-[0.68rem] sm:text-[0.72rem] text-[#6B7280] leading-[1.3] truncate">
                ZYROAI can make mistakes — verify important information.
              </p>
            </div>
          </div>
        )}
      </div>

      <AuthModal
        open={authModalOpen}
        lang={uiLang}
        activeUserId={currentUser?.id ?? null}
        savedAccounts={savedAccounts}
        rememberedEmails={rememberedEmails}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        onSwitchAccount={handleSwitchAccount}
        onRemoveSavedAccount={handleRemoveSavedAccount}
      />
      <ProUpgradeModal
        open={proModalOpen}
        lang={uiLang}
        onChangeLang={setUiLang}
        user={currentUser}
        token={sessionToken}
        onClose={() => setProModalOpen(false)}
        onRequireLogin={() => setAuthModalOpen(true)}
        onUserUpdated={setServerUser}
      />
    </div>
  );
}
