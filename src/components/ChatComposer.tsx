import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpenCheck,
  Check,
  ChevronDown,
  Code2,
  FileText,
  Languages,
  Loader2,
  Lock,
  Mic,
  Paperclip,
  PenLine,
  ShieldCheck,
  Sparkles,
  Square,
  TableProperties,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react';
import type { AssistantMode, ChatAttachment } from '../types';
import { ALLOWED_ATTACHMENT_MIME_TYPES, validateAttachment } from '../utils/solutionParser';
import { isTextReferenceFile, MAX_TEXT_ATTACHMENT_BYTES } from '../utils/canvasHelper';
import { formatRecordingDuration, normalizeAudioMimeType } from '../utils/audioHelper';
import { canUseAssistantMode } from '../utils/plans';

export interface TextReferenceAttachment {
  name: string;
  content: string;
  sizeBytes: number;
}

interface ChatComposerProps {
  value: string;
  assistantMode: AssistantMode;
  attachment: ChatAttachment | null;
  textRef: TextReferenceAttachment | null;
  error: string | null;
  isStreaming: boolean;
  isPro?: boolean;
  idToken?: string | null;
  menuPlacement?: 'up' | 'down';
  onChange: (val: string) => void;
  onAssistantModeChange: (mode: AssistantMode) => void;
  onRequireUpgrade?: () => void;
  onAttachmentChange: (att: ChatAttachment | null) => void;
  onTextRefChange: (ref: TextReferenceAttachment | null) => void;
  onErrorChange: (err: string | null) => void;
  onSend: (overrideText?: string) => void;
  onStop: () => void;
}

interface ModeOption {
  id: AssistantMode;
  label: string;
  subtitle: string;
  icon: typeof Sparkles;
  iconBg: string;
  iconText: string;
  group: 'core' | 'skill';
}

const MODE_OPTIONS: ModeOption[] = [
  {
    id: 'auto',
    label: 'Auto',
    subtitle: 'Adapts automatically to your prompt',
    icon: WandSparkles,
    iconBg: 'bg-[#EEFBE3]',
    iconText: 'text-[#3B8700]',
    group: 'core',
  },
  {
    id: 'fast',
    label: 'Daily',
    subtitle: 'Fast, clear everyday answers',
    icon: Zap,
    iconBg: 'bg-[#E9F6FF]',
    iconText: 'text-[#0284C7]',
    group: 'core',
  },
  {
    id: 'deep',
    label: 'Pro',
    subtitle: 'Deep analysis & complex reasoning',
    icon: Sparkles,
    iconBg: 'bg-[#FFF3E6]',
    iconText: 'text-[#D97706]',
    group: 'core',
  },
  {
    id: 'code',
    label: 'Code',
    subtitle: 'Write, debug, explain & test code',
    icon: Code2,
    iconBg: 'bg-[#EEFBE3]',
    iconText: 'text-[#2D6F00]',
    group: 'skill',
  },
  {
    id: 'writing',
    label: 'Writing',
    subtitle: 'Polish emails, essays & grammar',
    icon: PenLine,
    iconBg: 'bg-[#F3EEFF]',
    iconText: 'text-[#7C3AED]',
    group: 'skill',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    subtitle: 'Interactive quizzes & flashcards',
    icon: BookOpenCheck,
    iconBg: 'bg-[#FFF3E6]',
    iconText: 'text-[#D97706]',
    group: 'skill',
  },
  {
    id: 'translate',
    label: 'Translate',
    subtitle: 'Multilingual & IPA / Khmer phonetics',
    icon: Languages,
    iconBg: 'bg-[#E9F6FF]',
    iconText: 'text-[#0284C7]',
    group: 'skill',
  },
  {
    id: 'data',
    label: 'Data',
    subtitle: 'Analyze CSV tables & Excel formulas',
    icon: TableProperties,
    iconBg: 'bg-[#ECFDF5]',
    iconText: 'text-[#059669]',
    group: 'skill',
  },
  {
    id: 'security',
    label: 'Security',
    subtitle: 'Audit code, PDFs & harden websites',
    icon: ShieldCheck,
    iconBg: 'bg-[#FEE2E2]',
    iconText: 'text-[#DC2626]',
    group: 'skill',
  },
];

const ACCEPTED_FILE_TYPES = [
  ...ALLOWED_ATTACHMENT_MIME_TYPES,
  'text/*',
  '.txt',
  '.md',
  '.log',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.less',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.vue',
  '.svelte',
  '.py',
  '.rb',
  '.go',
  '.rs',
  '.sql',
  '.java',
  '.kt',
  '.swift',
  '.cs',
  '.c',
  '.h',
  '.hpp',
  '.cc',
  '.cpp',
  '.php',
  '.prisma',
  '.graphql',
  '.gql',
  '.sh',
  '.bash',
  '.zsh',
  '.ps1',
  '.bat',
  '.json',
  '.jsonc',
  '.xml',
  '.svg',
  '.yaml',
  '.yml',
  '.toml',
  '.ini',
  '.conf',
  '.cfg',
  '.nginx',
  '.htaccess',
  '.rules',
  '.csv',
  '.tsv',
  '.env.example',
  '.env.sample',
  '.gitignore',
  '.dockerignore',
].join(',');

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function ChatComposer({
  value,
  assistantMode,
  attachment,
  textRef,
  error,
  isStreaming,
  isPro = false,
  idToken = null,
  menuPlacement = 'up',
  onChange,
  onAssistantModeChange,
  onRequireUpgrade,
  onAttachmentChange,
  onTextRefChange,
  onErrorChange,
  onSend,
  onStop,
}: ChatComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const modeMenuRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);

  const effectiveDisplayMode: AssistantMode = canUseAssistantMode(assistantMode, isPro)
    ? assistantMode
    : 'auto';
  const activeModeOption =
    MODE_OPTIONS.find((o) => o.id === effectiveDisplayMode) ?? MODE_OPTIONS[0];
  const ActiveModeIcon = activeModeOption.icon;

  useEffect(() => {
    if (!modeMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(event.target as Node)) {
        setModeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModeMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [modeMenuOpen]);

  // High-accuracy voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const cleanupRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setAudioLevel(0);
  };

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = dataUrl.indexOf(',');
        resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '');
      };
      reader.onerror = () => reject(new Error('Could not read recorded audio.'));
      reader.readAsDataURL(blob);
    });

  const transcribeAndSend = async (blob: Blob, rawMimeType: string) => {
    if (blob.size < 400) {
      onErrorChange('Audio is too short. Please speak a bit longer and try again.');
      return;
    }

    setIsTranscribing(true);
    onErrorChange(null);

    try {
      const audioBase64 = await blobToBase64(blob);
      const mimeType = normalizeAudioMimeType(rawMimeType || blob.type || 'audio/webm');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ audioBase64, mimeType }),
      });

      const data = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!response.ok || !data.text) {
        throw new Error(data.error || 'Could not transcribe audio to text.');
      }

      const transcribed = data.text.trim();
      const combined = value.trim() ? `${value.trim()} ${transcribed}` : transcribed;
      onChange('');
      onSend(combined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong while transcribing.';
      onErrorChange(msg);
    } finally {
      setIsTranscribing(false);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupRecording();
      setIsRecording(false);
    }
  };

  const startRecording = async () => {
    if (isStreaming || isTranscribing) return;
    onErrorChange(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onErrorChange('Your browser does not support live audio recording.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      // Real-time audio level meter for visual feedback while speaking
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArr);
            let sum = 0;
            for (let i = 0; i < dataArr.length; i += 1) sum += dataArr[i];
            setAudioLevel(Math.min(1, sum / (dataArr.length * 140)));
            rafRef.current = window.requestAnimationFrame(tick);
          };
          rafRef.current = window.requestAnimationFrame(tick);
        }
      } catch {
        // Ignore visualizer failure; recording still runs cleanly
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedMime });
        chunksRef.current = [];
        cleanupRecording();
        setIsRecording(false);
        setRecordSeconds(0);
        void transcribeAndSend(blob, recordedMime);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 179) {
            stopRecording();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      cleanupRecording();
      setIsRecording(false);
      onErrorChange('Please allow microphone access to use voice input.');
    }
  };

  const handleVoiceToggle = () => {
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const buildPastedImageName = (mime: string): string => {
    const ext = mime.includes('jpeg') || mime.includes('jpg')
      ? 'jpg'
      : mime.includes('webp')
        ? 'webp'
        : 'png';
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `screenshot-${hh}${mm}${ss}.${ext}`;
  };

  const convertBlobToPngFile = (blob: Blob, name: string): Promise<File> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error('canvas unavailable'));
            return;
          }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (pngBlob) => {
              URL.revokeObjectURL(url);
              if (!pngBlob) {
                reject(new Error('png conversion failed'));
                return;
              }
              resolve(new File([pngBlob], name.replace(/\.[^.]+$/, '.png'), { type: 'image/png' }));
            },
            'image/png',
          );
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('image decode failed'));
      };
      img.src = url;
    });

  const processFile = useCallback(
    async (file: File) => {
      if (isTextReferenceFile(file.name, file.type)) {
        if (file.size > MAX_TEXT_ATTACHMENT_BYTES) {
          onErrorChange('File is too large. Maximum size is 250 KB.');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const text = typeof reader.result === 'string' ? reader.result : '';
          onAttachmentChange(null);
          onTextRefChange({
            name: file.name,
            content: text,
            sizeBytes: file.size,
          });
          onErrorChange(null);
        };
        reader.onerror = () => {
          onErrorChange('Could not read the selected file. Please try again.');
        };
        reader.readAsText(file, 'utf-8');
        return;
      }

      let preparedFile = file;
      const isAnyImage =
        file.type.startsWith('image/') ||
        (!file.type && /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name));
      if (isAnyImage && !ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type)) {
        try {
          preparedFile = await convertBlobToPngFile(
            file,
            file.name || buildPastedImageName('image/png'),
          );
        } catch {
          // Fall through to standard validation message
        }
      }

      const check = validateAttachment({
        name: preparedFile.name,
        type: preparedFile.type,
        size: preparedFile.size,
      });
      if (!check.ok) {
        onErrorChange(check.error ?? 'Unsupported file type.');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const commaIndex = dataUrl.indexOf(',');
        const base64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '';
        onTextRefChange(null);
        onAttachmentChange({
          name: preparedFile.name || buildPastedImageName(preparedFile.type),
          mimeType: preparedFile.type,
          base64,
          sizeBytes: preparedFile.size,
          previewUrl: preparedFile.type.startsWith('image/') ? dataUrl : undefined,
        });
        onErrorChange(null);
      };
      reader.onerror = () => {
        onErrorChange('Could not read the selected file. Please try again.');
      };
      reader.readAsDataURL(preparedFile);
    },
    [onAttachmentChange, onErrorChange, onTextRefChange],
  );

  const extractClipboardImage = useCallback((data: DataTransfer | null): File | null => {
    if (!data) return null;
    if (data.items) {
      for (let i = 0; i < data.items.length; i += 1) {
        const item = data.items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            const name =
              blob.name && blob.name !== 'image.png'
                ? blob.name
                : buildPastedImageName(blob.type || 'image/png');
            return new File([blob], name, { type: blob.type || 'image/png' });
          }
        }
      }
    }
    if (data.files) {
      for (let i = 0; i < data.files.length; i += 1) {
        const file = data.files[i];
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
          return file;
        }
      }
    }
    return null;
  }, []);

  const handleTextareaPaste = (e: ReactClipboardEvent<HTMLTextAreaElement>) => {
    const pastedImage = extractClipboardImage(e.clipboardData);
    if (!pastedImage) return;
    e.preventDefault();
    void processFile(pastedImage);
  };

  // Allow Ctrl+V / Cmd+V screenshot paste anywhere in the chat screen (even if input isn't focused)
  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      if (isRecording || isTranscribing) return;
      const target = e.target as HTMLElement | null;
      if (target === textareaRef.current) return; // Handled directly by onPaste
      const tag = target?.tagName?.toLowerCase();
      if (
        (tag === 'input' || tag === 'textarea' || target?.isContentEditable) &&
        target !== textareaRef.current
      ) {
        return;
      }
      const pastedImage = extractClipboardImage(e.clipboardData);
      if (!pastedImage) return;
      e.preventDefault();
      void processFile(pastedImage);
      textareaRef.current?.focus();
    };
    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [extractClipboardImage, isRecording, isTranscribing, processFile]);

  // Reset textarea height cleanly to 1 sleek line when draft is cleared after sending
  useEffect(() => {
    if (!value && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }, [value]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      stopRecording();
      return;
    }
    if (isStreaming) {
      onStop();
      return;
    }
    if (isTranscribing) return;
    onSend();
  };

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-[18px] sm:rounded-[20px] bg-white border-2 transition-all px-2.5 py-2 sm:px-3 sm:py-2.5 shadow-[0_3px_0_#E5E7EB] ${
        isDragging
          ? 'border-[#58CC02] bg-[#F4FDE9]'
          : isRecording
            ? 'border-[#EA3838] bg-[#FFF8F8] shadow-[0_3px_0_#FECACA]'
            : 'border-[#E5E7EB] focus-within:border-[#58CC02] focus-within:shadow-[0_3px_0_#C2EBA0]'
      }`}
    >
      {error && (
        <div
          role="alert"
          className="mb-2.5 flex items-start gap-2 px-3.5 py-2 rounded-2xl bg-red-50 border-2 border-red-200 text-[#B91C1C] text-[0.84rem] font-medium"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {attachment && (
        <div className="mb-2.5 flex items-center justify-between gap-2.5 p-2 pr-2.5 rounded-2xl bg-[#F6FCEF] border-2 border-[#D9F2C2]">
          <div className="flex items-center gap-2.5 min-w-0">
            {attachment.previewUrl ? (
              <img
                src={attachment.previewUrl}
                alt={`Attachment ${attachment.name}`}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#D9F2C2]"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-white border border-[#D9F2C2] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-[#46A302]" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[0.84rem] font-bold text-[#1F2937] truncate">
                {attachment.name}
              </p>
              <p className="text-[0.74rem] text-[#6B7280]">
                {attachment.mimeType === 'application/pdf' ? 'PDF document' : 'Image'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAttachmentChange(null)}
            aria-label={`Remove ${attachment.name}`}
            className="btn-liquid-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {textRef && (
        <div className="mb-2.5 flex items-center justify-between gap-2.5 p-2 pr-2.5 rounded-2xl bg-[#F6FCEF] border-2 border-[#D9F2C2]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white border border-[#D9F2C2] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-[#46A302]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[0.84rem] font-bold text-[#1F2937] truncate">
                {textRef.name}
              </p>
              <p className="text-[0.74rem] text-[#6B7280]">Code / config / text file</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onTextRefChange(null)}
            aria-label={`Remove ${textRef.name}`}
            className="btn-liquid-glass w-8 h-8 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Live Recording / Transcribing Banner */}
      {isRecording && (
        <div className="mb-2 px-3.5 py-2 rounded-2xl bg-[#FFF0F0] border-2 border-[#FECACA] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA3838] animate-pulse shrink-0" />
            <span className="text-[0.84rem] font-bold text-[#B91C1C] truncate">
              Listening… {formatRecordingDuration(recordSeconds)}
            </span>
          </div>
          <div className="flex items-center gap-1 h-5 shrink-0" aria-hidden="true">
            {[0.45, 0.85, 1, 0.7, 0.5].map((scale, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-[#EA3838] transition-[height] duration-75"
                style={{ height: `${Math.max(5, Math.round(scale * (6 + audioLevel * 14)))}px` }}
              />
            ))}
          </div>
        </div>
      )}

      {isTranscribing && (
        <div className="mb-2 px-3.5 py-2 rounded-2xl bg-[#EFFAE6] border-2 border-[#C2EBA0] flex items-center gap-2.5 text-[#2E7200] text-[0.84rem] font-bold">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          <span>Transcribing your voice message…</span>
        </div>
      )}

      <label htmlFor="chat-prompt-input" className="sr-only">
        Message ZYROAI
      </label>
      <textarea
        ref={textareaRef}
        id="chat-prompt-input"
        rows={1}
        value={value}
        onPaste={handleTextareaPaste}
        onChange={(e) => {
          onChange(e.target.value);
          if (error) onErrorChange(null);
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!isStreaming && !isRecording && !isTranscribing) onSend();
          }
        }}
        placeholder={
          assistantMode === 'code'
            ? 'Describe the code to write, debug, or explain…'
            : assistantMode === 'writing'
              ? 'Paste text to polish, or describe an essay / email…'
              : assistantMode === 'quiz'
                ? 'Topic or lesson to turn into quizzes & flashcards…'
                : assistantMode === 'translate'
                  ? 'Text or phrase to translate with pronunciation…'
                  : assistantMode === 'data'
                    ? 'Paste CSV data, attach a file, or ask for Excel formulas…'
                    : assistantMode === 'security'
                      ? 'Paste code, upload a PDF/file, or ask how to protect your website…'
                      : assistantMode === 'deep' && isPro
                        ? 'Ask a deep Pro question, or paste an image (Ctrl+V)…'
                        : 'Ask anything in any language… (Ctrl+V image)'
        }
        className="w-full max-h-[128px] bg-transparent px-1.5 sm:px-2 pt-0.5 pb-1 text-[0.9rem] sm:text-[0.94rem] leading-[1.5] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-none"
      />

      {/* Compact controls row with Liquid Glass secondary controls */}
      <div className="relative flex items-center justify-between gap-1.5 pt-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            onChange={handleFileChange}
            className="hidden"
            aria-label="Attach PDF, image, code, or config file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRecording || isTranscribing}
            aria-label="Attach file"
            className="btn-liquid-glass h-8 sm:h-8.5 px-2.5 sm:px-3 text-[0.75rem] sm:text-[0.79rem] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Paperclip className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Attach</span>
          </button>

          {/* Unified Mode & Specialist Skills Dropdown */}
          <div ref={modeMenuRef}>
            <button
              type="button"
              onClick={() => setModeMenuOpen((prev) => !prev)}
              disabled={isRecording || isTranscribing}
              aria-haspopup="menu"
              aria-expanded={modeMenuOpen}
              aria-label={`AI mode: ${activeModeOption.label}`}
              className={`${
                effectiveDisplayMode === 'auto' ? 'btn-liquid-glass' : 'btn-hd-primary rounded-full'
              } h-8 sm:h-8.5 px-3 sm:px-3.5 text-[0.75rem] sm:text-[0.8rem] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0`}
            >
              <ActiveModeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activeModeOption.label}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  modeMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {modeMenuOpen && (
              <div
                role="menu"
                aria-label="ZYROAI modes and skills"
                className={`absolute left-0 z-40 w-[min(100%,336px)] sm:w-[348px] max-h-[min(78vh,430px)] overflow-y-auto chat-scroll rounded-[20px] bg-white/95 backdrop-blur-xl border-2 border-[#E5E7EB] p-1.5 shadow-[0_14px_34px_rgba(15,23,42,0.14),0_4px_0_#E5E7EB] space-y-1 ${
                  menuPlacement === 'down' ? 'top-full mt-1.5' : 'bottom-full mb-2'
                }`}
              >
                <div className="grid grid-cols-3 gap-1">
                  {MODE_OPTIONS.filter((o) => o.group === 'core').map((option) => {
                    const Icon = option.icon;
                    const isLocked = !canUseAssistantMode(option.id, isPro);
                    const selected = !isLocked && option.id === effectiveDisplayMode;
                    const shortHint = isLocked
                      ? 'Upgrade'
                      : option.id === 'auto'
                        ? 'Smart'
                        : option.id === 'fast'
                          ? 'Fast'
                          : 'Deep';
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role={isLocked ? 'menuitem' : 'menuitemradio'}
                        aria-checked={isLocked ? undefined : selected}
                        aria-label={
                          isLocked
                            ? `${option.label} mode (locked — Pro subscription required)`
                            : `${option.label}: ${option.subtitle}`
                        }
                        onClick={() => {
                          setModeMenuOpen(false);
                          if (isLocked) {
                            onRequireUpgrade?.();
                            return;
                          }
                          onAssistantModeChange(option.id);
                        }}
                        className={`relative rounded-xl px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 text-center transition-colors cursor-pointer border ${
                          selected
                            ? 'bg-[#EEFBE3] border-[#8ED94A] text-[#1F2937]'
                            : isLocked
                              ? 'bg-[#FFFBEB] border-[#FDE68A] hover:bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#F9FAFB]/70 border-transparent hover:bg-[#F3F4F6] text-[#1F2937]'
                        }`}
                      >
                        {isLocked && (
                          <Lock
                            className="w-3 h-3 text-[#B45309] absolute top-1.5 right-1.5"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`w-6.5 h-6.5 rounded-lg ${option.iconBg} ${option.iconText} flex items-center justify-center shrink-0 ${
                            isLocked ? 'opacity-85' : ''
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
                        </span>
                        <span className="block text-[0.76rem] font-extrabold leading-tight">
                          {option.label}
                        </span>
                        <span
                          className={`block text-[0.64rem] leading-none ${
                            isLocked ? 'text-[#B45309] font-bold' : 'text-[#6B7280]'
                          }`}
                        >
                          {shortHint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-0.5 px-1.5 flex items-center gap-2">
                  <span className="text-[0.64rem] font-extrabold uppercase tracking-wider text-[#6B7280]">
                    Specialist Skills
                  </span>
                  <span className="flex-1 h-px bg-[#E5E7EB]" aria-hidden="true" />
                </div>

                <div className="space-y-0.5">
                  {MODE_OPTIONS.filter((o) => o.group === 'skill').map((option) => {
                    const Icon = option.icon;
                    const selected = option.id === assistantMode;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          onAssistantModeChange(option.id);
                          setModeMenuOpen(false);
                        }}
                        className={`w-full rounded-xl px-2 py-1 flex items-center gap-2 text-left transition-colors cursor-pointer ${
                          selected ? 'bg-[#EEFBE3] text-[#1F2937]' : 'hover:bg-[#F3F4F6] text-[#1F2937]'
                        }`}
                      >
                        <span
                          className={`w-6.5 h-6.5 rounded-lg ${option.iconBg} ${option.iconText} flex items-center justify-center shrink-0`}
                        >
                          <Icon className="w-3.5 h-3.5 stroke-[2.3]" aria-hidden="true" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[0.8rem] font-extrabold leading-tight">
                            {option.label}
                          </span>
                          <span className="block text-[0.68rem] text-[#6B7280] leading-tight truncate">
                            {option.subtitle}
                          </span>
                        </span>
                        {selected && (
                          <Check className="w-4 h-4 text-[#46A302] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleVoiceToggle}
            disabled={isStreaming || isTranscribing}
            aria-label={isRecording ? 'Stop recording and send' : 'Voice input'}
            aria-pressed={isRecording}
            className={`${
              isRecording ? 'btn-voice-recording rounded-full' : 'btn-liquid-glass'
            } w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center shrink-0 cursor-pointer`}
          >
            {isRecording ? (
              <Square className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4 stroke-[2.3]" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            disabled={isTranscribing}
            aria-label={
              isRecording
                ? 'Stop and send audio'
                : isStreaming
                  ? 'Stop response'
                  : 'Send message'
            }
            className="btn-hd-primary w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center shrink-0 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02] focus-visible:ring-offset-2"
          >
            {isTranscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : isStreaming ? (
              <Square className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
            ) : (
              <ArrowUp className="w-4.5 h-4.5 stroke-[2.6]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
