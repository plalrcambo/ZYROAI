import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Link2,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ChatMessage, LessonImage } from '../types';
import { stripThaiCharacters } from '../utils/canvasHelper';
import { classifyTaskSpecialty, isDocumentTaskPrompt } from '../utils/chatMemory';
import {
  buildExportableDocument,
  buildPrintableHtmlDocument,
  isExportableDocumentReply,
} from '../utils/documentExport';
import { stripUnwantedEmojis } from '../utils/textQuality';
import {
  buildDefaultFollowUpBranches,
  isMathHomeworkPrompt,
  parseTutorBlocks,
} from '../utils/tutorFlow';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
import { InteractiveFlashcards, InteractiveQuizCard } from './InteractiveStudyCards';
import { MathMarkdown } from './MathMarkdown';
import { ThinkingIndicator } from './ThinkingBanner';

interface ChatMessageItemProps {
  message: ChatMessage;
  isLastAssistant: boolean;
  isStreaming: boolean;
  allowPraiseEmoji?: boolean;
  prevUserText?: string;
  onEditResend: (messageId: string, newText: string) => void;
  onRegenerate: () => void;
  onQuickFollowUp: (prompt: string) => void;
}

export function ChatMessageItem({
  message,
  isLastAssistant,
  isStreaming,
  allowPraiseEmoji = false,
  prevUserText = '',
  onEditResend,
  onRegenerate,
  onQuickFollowUp,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content);
  const [showTrace, setShowTrace] = useState(false);
  const [activeImage, setActiveImage] = useState<LessonImage | null>(null);
  const [showDocEdit, setShowDocEdit] = useState(false);
  const [docEditInstruction, setDocEditInstruction] = useState('');

  const triggerTextDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadDocument = (format: 'md' | 'txt' | 'html') => {
    const doc = buildExportableDocument(message.content);
    if (format === 'md') {
      triggerTextDownload(doc.markdown, `${doc.filenameBase}.md`, 'text/markdown;charset=utf-8');
    } else if (format === 'txt') {
      triggerTextDownload(doc.markdown, `${doc.filenameBase}.txt`, 'text/plain;charset=utf-8');
    } else {
      const htmlContent = doc.rawHtmlBlock ?? buildPrintableHtmlDocument(doc.title, doc.markdown);
      triggerTextDownload(htmlContent, `${doc.filenameBase}.html`, 'text/html;charset=utf-8');
    }
  };

  const handleDocEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    const note = docEditInstruction.trim();
    if (!note) return;
    setShowDocEdit(false);
    setDocEditInstruction('');
    onQuickFollowUp(`Please edit and improve the document/code above with these changes:\n${note}`);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadImage = (img: LessonImage) => {
    const safeName =
      (img.title || 'zyroai-image')
        .replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .trim()
        .slice(0, 40)
        .replace(/\s+/g, '-') || 'zyroai-image';

    if (img.url.startsWith('data:image/svg+xml')) {
      const imageEl = new Image();
      imageEl.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 768;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(imageEl, 0, 0, 1024, 768);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${safeName}.png`;
        link.click();
      };
      imageEl.src = img.url;
      return;
    }

    const link = document.createElement('a');
    link.href = img.url;
    link.download = img.url.startsWith('data:image/png')
      ? `${safeName}.png`
      : img.url.startsWith('data:image/webp')
        ? `${safeName}.webp`
        : `${safeName}.jpg`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = editDraft.trim();
    if (!clean) return;
    setIsEditing(false);
    onEditResend(message.id, clean);
  };

  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-2 group">
        {isEditing ? (
          <form onSubmit={handleEditSubmit} className="w-full max-w-[85%] space-y-2.5">
            <label htmlFor={`edit-${message.id}`} className="sr-only">
              Edit message
            </label>
            <textarea
              id={`edit-${message.id}`}
              rows={3}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              className="w-full rounded-2xl border-2 border-[#8ED94A] bg-[#F7FDF2] px-4 py-3 text-[0.95rem] leading-[1.6] text-[#111827] focus:border-[#58CC02] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(false);
                }}
                className="btn-liquid-glass px-4 py-1.5 text-[0.8rem] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-hd-primary px-4 py-1.5 text-[0.8rem] rounded-full cursor-pointer"
              >
                Send again
              </button>
            </div>
          </form>
        ) : (
          <div className="max-w-[88%] sm:max-w-[78%] space-y-2 flex flex-col items-end">
            {message.attachment && (
              <div className="flex items-center gap-2.5 p-2 pr-3.5 rounded-2xl bg-[#F4FDE9] border-2 border-[#C2EBA0]">
                {message.attachment.previewUrl ? (
                  <img
                    src={message.attachment.previewUrl}
                    alt={`Attachment ${message.attachment.name}`}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[#46A302]" aria-hidden="true" />
                  </div>
                )}
                <span className="text-[0.82rem] font-bold text-[#2F7500] truncate max-w-[180px]">
                  {message.attachment.name}
                </span>
              </div>
            )}

            {message.content && (
              <div className="rounded-2xl rounded-tr-md bg-[#EEFBE3] border-2 border-[#C2EBA0] px-4 sm:px-5 py-2.5 sm:py-3 text-[0.95rem] leading-[1.68] text-[#111827] whitespace-pre-wrap break-words shadow-[0_3px_0_#C2EBA0]">
                {message.content}
              </div>
            )}

            {message.content && !isStreaming && (
              <button
                type="button"
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(true);
                }}
                className="btn-liquid-glass px-3 py-1 text-[0.74rem] inline-flex items-center gap-1 opacity-85 hover:opacity-100 cursor-pointer"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const hasTrace = Boolean(message.trace && message.trace.length > 0);
  const hasSources = Boolean(message.sources && message.sources.length > 0);
  const allowThaiScript = /[\u0E00-\u0E7F]/.test(prevUserText);
  const rawDisplayContent = stripUnwantedEmojis(
    allowThaiScript ? message.content : stripThaiCharacters(message.content),
    allowPraiseEmoji
  );
  const parsedTutor = parseTutorBlocks(rawDisplayContent);
  const displayContent = parsedTutor.bodyMarkdown;
  const specialty = classifyTaskSpecialty(prevUserText, false, message.assistantMode);
  const isFocusedSkill =
    message.assistantMode === 'code' ||
    message.assistantMode === 'writing' ||
    message.assistantMode === 'quiz' ||
    message.assistantMode === 'translate' ||
    message.assistantMode === 'data' ||
    message.assistantMode === 'security';
  const isMathCoach = !isFocusedSkill && isMathHomeworkPrompt(prevUserText);
  const replyFinished = Boolean(message.content) && !(isStreaming && isLastAssistant) && !message.error;
  const isDocExportable =
    replyFinished &&
    isExportableDocumentReply(displayContent, isDocumentTaskPrompt(prevUserText));
  const showStructuredSummary =
    replyFinished &&
    (Boolean(parsedTutor.summaryText) ||
      isMathCoach ||
      specialty === 'study' ||
      specialty === 'essay' ||
      specialty === 'coding' ||
      specialty === 'quiz' ||
      specialty === 'translate' ||
      specialty === 'data' ||
      specialty === 'diagram' ||
      specialty === 'security' ||
      specialty === 'research');
  const effectiveBranches =
    parsedTutor.branches.length > 0
      ? parsedTutor.branches
      : buildDefaultFollowUpBranches(specialty, isMathCoach);
  const summaryFallback = isMathCoach
    ? 'Use the formula and steps above to try solving it yourself first. Pick any next step below to continue!'
    : specialty === 'diagram'
      ? 'Your paper diagram is ready above! Use the starting steps to try solving it, or choose a next step below.'
      : specialty === 'essay'
        ? 'Writing draft and polish complete. Pick an option below to refine tone, structure, or examples!'
        : specialty === 'coding'
          ? 'The code above is ready to run. Pick an option below to walk through it or add tests!'
          : specialty === 'quiz'
            ? 'Your interactive quiz and flashcards are ready above. Pick a next step below to keep practicing!'
            : specialty === 'translate'
              ? 'Translation and pronunciation guide ready. Pick a follow-up below for examples or formal tone!'
              : specialty === 'data'
                ? 'Data analysis complete. Pick an option below for formulas, insights, or chart suggestions!'
                : specialty === 'security'
                  ? 'Defensive security review ready — apply the hardened code and safeguards above to protect your site.'
                  : specialty === 'research'
                    ? 'Summarized from verified sources. Pick an option below to dig deeper!'
                    : 'Key takeaway ready! Choose a quick follow-up below to continue exploring.';
  const summaryBody = parsedTutor.summaryText || summaryFallback;
  const thinkingLabel =
    specialty === 'diagram'
      ? 'Drawing diagram on paper'
      : specialty === 'image_gen'
        ? 'Designing image'
        : specialty === 'security'
          ? 'Auditing security'
          : specialty === 'coding'
            ? 'Writing code'
            : specialty === 'essay'
              ? 'Polishing writing'
              : specialty === 'quiz'
                ? 'Creating quiz'
                : specialty === 'translate'
                  ? 'Translating'
                  : specialty === 'data'
                    ? 'Analyzing data'
                    : 'Thinking';
  const showThinkingPlaceholder =
    isStreaming &&
    isLastAssistant &&
    !displayContent &&
    parsedTutor.quizItems.length === 0 &&
    parsedTutor.flashcards.length === 0 &&
    !message.error;

  const hasVisualHero = Boolean(
    message.images &&
      message.images.some(
        (i) => i.isGenerated && i.url.startsWith('data:image/svg+xml')
      )
  );

  const renderImagesBlock = () => {
    if (!message.images || message.images.length === 0) return null;
    return (
      <div className="space-y-2 pt-1">
        <p className="text-[0.8rem] font-bold text-[#3B8700]">
          {message.images.some((i) =>
            /Paper Diagram|Exact Math Infographic|Science & Math Studio/i.test(i.credit || '')
          )
            ? 'Educational Diagram & Formula View'
            : message.images.some((i) => /Brand Studio/i.test(i.credit || ''))
              ? 'Custom Vector Logo (Free · No Watermark)'
              : message.images.some((i) => i.isGenerated)
                ? 'Generated Artwork (Free)'
                : `Reference Images (${message.images.length})`}
        </p>
        <div
          className={`grid gap-3 ${
            message.images.length === 1
              ? 'grid-cols-1 max-w-xl'
              : message.images.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {message.images.map((img, idx) => {
            const isVectorCard = Boolean(
              img.isGenerated && img.url.startsWith('data:image/svg+xml')
            );
            return (
              <figure
                key={img.isGenerated ? `gen-${idx}` : img.thumbUrl}
                className="rounded-2xl bg-white border-2 border-[#E5E7EB] shadow-[0_3px_0_#E5E7EB] overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setActiveImage(img)}
                  aria-label={`Expand image ${img.title}`}
                  className={`relative group aspect-[4/3] w-full overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02] ${
                    isVectorCard ? 'bg-[#FFFEFA] p-1.5' : 'bg-[#F6FCEF]'
                  }`}
                >
                  <img
                    src={img.thumbUrl}
                    alt={img.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full transition-transform duration-300 ${
                      isVectorCard
                        ? 'object-contain group-hover:scale-[1.02]'
                        : 'object-cover group-hover:scale-105'
                    }`}
                  />
                  <span className="pointer-events-none absolute right-2.5 bottom-2.5 z-10">
                    <span className="w-8 h-8 rounded-full btn-liquid-glass text-[#2E7200] flex items-center justify-center">
                      <ZoomIn className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </span>
                </button>
                <figcaption className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <p className="text-[0.8rem] font-bold text-[#1F2937] line-clamp-2 leading-[1.45]">
                    {img.title}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    {img.sourceUrl ? (
                      <a
                        href={img.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[0.7rem] text-[#46A302] hover:underline truncate"
                      >
                        <span className="truncate">{img.credit || 'Wikimedia Commons'}</span>
                        <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-[0.72rem] font-semibold text-[#46A302] truncate">
                        {img.credit || 'ZYROAI · Free'}
                      </span>
                    )}
                    {img.isGenerated && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isLastAssistant && !isStreaming && (
                          <button
                            type="button"
                            onClick={onRegenerate}
                            aria-label="Generate a new variation"
                            title="New variation"
                            className="btn-liquid-glass px-2 py-1 text-[0.72rem] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" aria-hidden="true" />
                            <span>Retry</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadImage(img)}
                          className="btn-liquid-glass px-2.5 py-1 text-[0.72rem] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>Save</span>
                        </button>
                      </div>
                    )}
                  </div>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex items-start gap-2.5 sm:gap-3.5 w-full min-w-0">
      {/* Custom ZYROAI brand icon avatar */}
      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-[10px] sm:rounded-[12px] overflow-hidden shadow-[0_4px_12px_rgba(2,132,199,0.24)] ring-1 ring-white/90 shrink-0">
        <img
          src={zyroIcon}
          alt="ZYROAI"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.52] select-none"
        />
      </div>

      <div className="flex-1 min-w-0 max-w-full space-y-3">
        {/* Math Coach mode indicator */}
        {isMathCoach && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EEFBE3] border-2 border-[#B6E786] px-3 py-1 text-[0.75rem] font-bold text-[#2D6F00]">
            <GraduationCap className="w-4 h-4 shrink-0 text-[#46A302]" aria-hidden="true" />
            <span>Guided Tutor — Formula &amp; Steps to help you understand</span>
          </div>
        )}

        {/* Optional collapsible live research trace */}
        {hasTrace && (
          <div>
            <button
              type="button"
              onClick={() => setShowTrace((prev) => !prev)}
              aria-expanded={showTrace}
              className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Research steps ({message.trace!.length})</span>
              {showTrace ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {showTrace && (
              <ol className="mt-2.5 p-3.5 rounded-2xl bg-[#F6FCEF] border-2 border-[#D9F2C2] space-y-2.5">
                {message.trace!.map((step) => (
                  <li key={step.id} className="flex items-start gap-2 text-[0.82rem]">
                    {step.kind === 'search' ? (
                      <Search className="w-3.5 h-3.5 text-[#46A302] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : step.kind === 'url' ? (
                      <Link2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#3B8700] shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-[#1F2937]">{step.label}</p>
                      {step.detail && (
                        <p className="text-[#4B5563] leading-[1.5] break-words">{step.detail}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {/* Clean HD inline thinking indicator while waiting for first token */}
        {showThinkingPlaceholder && (
          <ThinkingIndicator
            isImageGen={specialty === 'image_gen'}
            label={thinkingLabel}
          />
        )}

        {/* Error banner with one-tap retry */}
        {message.error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-red-50 border-2 border-red-200 text-[#991B1B] text-[0.9rem] leading-[1.6]"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{message.error}</span>
            </div>
            {isLastAssistant && !isStreaming && (
              <button
                type="button"
                onClick={onRegenerate}
                className="btn-liquid-glass px-3.5 py-1.5 text-[0.78rem] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}

        {/* Paper diagrams & custom vector logos sit prominently ABOVE the explanation */}
        {hasVisualHero && renderImagesBlock()}

        {/* Main formatted answer */}
        {displayContent && (
          <MathMarkdown
            content={displayContent}
            securityContext={specialty === 'security' || message.assistantMode === 'security'}
          />
        )}

        {/* Interactive quiz & flashcard blocks when emitted */}
        {parsedTutor.quizItems.length > 0 && (
          <InteractiveQuizCard questions={parsedTutor.quizItems} />
        )}
        {parsedTutor.flashcards.length > 0 && (
          <InteractiveFlashcards cards={parsedTutor.flashcards} />
        )}

        {/* Real verified educational photos OR raster AI-generated artwork */}
        {!hasVisualHero && renderImagesBlock()}

        {/* In-page Lightbox Modal for full-size educational image */}
        {activeImage && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeImage.title}
            className="fixed inset-0 z-50 bg-[#111827]/75 backdrop-blur-xs p-4 flex items-center justify-center"
            onClick={() => setActiveImage(null)}
          >
            <div
              className="relative w-full max-w-3xl rounded-3xl bg-white border-2 border-[#E5E7EB] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b-2 border-[#E5E7EB] flex items-center justify-between gap-3">
                <p className="text-[0.9rem] font-bold text-[#1F2937] truncate">
                  {activeImage.title}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveImage(null)}
                  aria-label="Close image"
                  className="btn-liquid-glass w-9 h-9 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="bg-[#F6FCEF] max-h-[70vh] flex items-center justify-center overflow-auto p-3">
                <img
                  src={activeImage.url}
                  alt={activeImage.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto object-contain rounded-xl"
                />
              </div>
              <div className="px-4 py-2.5 border-t-2 border-[#E5E7EB] flex items-center justify-between gap-2 text-[0.78rem] text-[#4B5563]">
                <span className="truncate">
                  {activeImage.credit || (activeImage.isGenerated ? 'ZYROAI · Free' : 'Wikimedia Commons')}
                </span>
                {activeImage.isGenerated ? (
                  <button
                    type="button"
                    onClick={() => handleDownloadImage(activeImage)}
                    className="btn-hd-primary px-3.5 py-1.5 text-[0.76rem] rounded-full inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download PNG</span>
                  </button>
                ) : activeImage.sourceUrl ? (
                  <a
                    href={activeImage.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] inline-flex items-center gap-1.5 shrink-0"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* Verified grounded web sources */}
        {hasSources && (
          <div className="pt-2 space-y-2">
            <p className="text-[0.8rem] font-bold text-[#3B8700]">
              Sources ({message.sources!.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {message.sources!.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-liquid-glass px-3 py-1.5 text-[0.76rem] inline-flex items-center gap-1.5 max-w-full"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[220px]">{src.title || src.domain}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* HD Summary Box + 3-Step Right-Turning Elbow Arrow Branch Tree */}
        {showStructuredSummary && (
          <div className="pt-2">
            <div className="summary-card-hd p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-white border-2 border-[#B6E786] flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-4 h-4 text-[#46A302]" aria-hidden="true" />
                </div>
                <span className="text-[0.88rem] font-extrabold text-[#2B6B00] tracking-tight">
                  {isMathCoach
                    ? 'Key Takeaway & Next Steps'
                    : specialty === 'security'
                      ? 'Security Summary & Next Steps'
                      : 'Summary'}
                </span>
              </div>
              <div className="text-[0.94rem] leading-[1.9] text-[#1F2937] [&_.study-prose]:text-[0.94rem] [&_.katex-display]:my-2">
                <MathMarkdown content={summaryBody} />
              </div>
            </div>

            {isLastAssistant && !isStreaming && effectiveBranches.length > 0 && (
              <div className="relative pl-6 sm:pl-8 pt-2.5 space-y-2.5">
                {effectiveBranches.map((branch, idx) => {
                  const isLast = idx === effectiveBranches.length - 1;
                  return (
                    <div key={`${branch.label}-${idx}`} className="relative flex items-center">
                      {/* Straight vertical trunk line extending seamlessly down from summary card */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -left-[11px] sm:-left-[15px] w-[2.5px] bg-[#6CE112] ${
                          idx === 0 ? '-top-1.5' : '-top-2.5'
                        } ${isLast ? 'bottom-1/2' : '-bottom-2.5'}`}
                      />
                      {/* Smooth right-turning elbow connector + arrowhead */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 28 24"
                        className="pointer-events-none absolute -left-[12px] sm:-left-[16px] top-1/2 -translate-y-1/2 w-6 h-5 sm:w-7 sm:h-6 text-[#58CC02] overflow-visible"
                        fill="none"
                      >
                        <path
                          d="M1 0 V6 Q1 12 7 12 H22"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <path
                          d="M17.5 7.5 L23 12 L17.5 16.5"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>

                      <button
                        type="button"
                        onClick={() => onQuickFollowUp(branch.prompt)}
                        className="branch-card-hd ml-4 sm:ml-5 flex-1 min-w-0 px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-[#EEFBE3] border border-[#B6E786] text-[#2F7500] text-[0.75rem] font-extrabold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-[0.86rem] sm:text-[0.9rem] font-bold text-[#1F2937] group-hover:text-[#2A6400] leading-[1.55]">
                            {branch.label}
                          </span>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 shrink-0 text-[#58CC02] transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tactile action buttons below completed reply */}
        {message.content && !(isStreaming && isLastAssistant) && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              {isDocExportable && (
                <>
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument('html')}
                    title="Download printable HTML (open and Print → Save as PDF)"
                    className="btn-liquid-glass px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>HTML / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument('md')}
                    className="btn-liquid-glass px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>.md</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument('txt')}
                    className="btn-liquid-glass px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>.txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDocEdit((prev) => !prev)}
                    className="btn-liquid-glass px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit doc</span>
                  </button>
                </>
              )}

              {isLastAssistant && (
                <>
                  <button
                    type="button"
                    onClick={onRegenerate}
                    className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Regenerate</span>
                  </button>
                  {!showStructuredSummary && (
                    <>
                      <button
                        type="button"
                        onClick={() => onQuickFollowUp('Please summarize the answer above more concisely.')}
                        className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] cursor-pointer"
                      >
                        Shorter
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickFollowUp('Please explain the answer above in more detail with examples.')}
                        className="btn-liquid-glass px-3.5 py-1.5 text-[0.76rem] cursor-pointer"
                      >
                        More detail
                      </button>
                    </>
                  )}
                </>
              )}
            </div>

            {showDocEdit && (
              <form onSubmit={handleDocEditSubmit} className="flex flex-col sm:flex-row gap-2 max-w-xl">
                <input
                  type="text"
                  value={docEditInstruction}
                  onChange={(e) => setDocEditInstruction(e.target.value)}
                  placeholder="Describe how to revise this document (e.g. shorten, add Khmer summary, fix section 2)..."
                  className="flex-1 rounded-xl border-2 border-[#B6E786] bg-white px-3.5 py-2 text-[0.84rem] text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#58CC02] focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="btn-hd-banana px-3.5 py-2 text-[0.78rem] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    Apply Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDocEdit(false)}
                    className="btn-liquid-glass px-3 py-2 text-[0.78rem] rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
