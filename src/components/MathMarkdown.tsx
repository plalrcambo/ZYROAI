import {
  Children,
  cloneElement,
  isValidElement,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eye,
  Info,
  Maximize2,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { detectCodeTheme, tokenizeCodeLines } from '../utils/codeHighlight';
import { sanitizeSafeUrl } from '../utils/solutionParser';
import { detectCalloutTone } from '../utils/textQuality';
import { sanitizeMathKhmerOverlap } from '../utils/tutorFlow';
import { buildPreviewDocument, isPreviewableWebCode } from '../utils/websitePreview';

interface MathMarkdownProps {
  content: string;
  className?: string;
  inline?: boolean;
  securityContext?: boolean;
}

const BADGE_CLASS_MAP: Record<string, string> = {
  critical: 'zyro-badge zyro-badge-critical',
  danger: 'zyro-badge zyro-badge-critical',
  vulnerable: 'zyro-badge zyro-badge-critical',
  'គ្រោះថ្នាក់': 'zyro-badge zyro-badge-critical',
  high: 'zyro-badge zyro-badge-high',
  'ហានិភ័យខ្ពស់': 'zyro-badge zyro-badge-high',
  medium: 'zyro-badge zyro-badge-medium',
  warning: 'zyro-badge zyro-badge-medium',
  caution: 'zyro-badge zyro-badge-medium',
  'ប្រយ័ត្ន': 'zyro-badge zyro-badge-medium',
  low: 'zyro-badge zyro-badge-low',
  info: 'zyro-badge zyro-badge-low',
  note: 'zyro-badge zyro-badge-low',
  'ចំណាំ': 'zyro-badge zyro-badge-low',
  safe: 'zyro-badge zyro-badge-safe',
  fixed: 'zyro-badge zyro-badge-safe',
  hardened: 'zyro-badge zyro-badge-safe',
  'ការពារ': 'zyro-badge zyro-badge-safe',
  key: 'zyro-badge zyro-badge-key',
  important: 'zyro-badge zyro-badge-key',
  tip: 'zyro-badge zyro-badge-key',
  'សំខាន់': 'zyro-badge zyro-badge-key',
};

const INLINE_DECORATION_REGEX =
  /(==[^=\n]+?==|\[(?:CRITICAL|DANGER|VULNERABLE|HIGH|MEDIUM|WARNING|CAUTION|LOW|INFO|NOTE|SAFE|FIXED|HARDENED|KEY|IMPORTANT|TIP|គ្រោះថ្នាក់|ហានិភ័យខ្ពស់|ប្រយ័ត្ន|ចំណាំ|ការពារ|សំខាន់)\])/gi;

const CALLOUT_PREFIX_REGEX =
  /^\s*\[!(?:critical|danger|error|warning|caution|safe|fixed|hardened|info|note|tip)\]\s*/i;

const LANGUAGE_LABELS: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  py: 'Python',
  python: 'Python',
  sql: 'SQL',
  sh: 'Shell',
  bash: 'Bash',
  zsh: 'Zsh',
  json: 'JSON',
  jsonc: 'JSONC',
  html: 'HTML',
  css: 'CSS',
  scss: 'SCSS',
  yaml: 'YAML',
  yml: 'YAML',
  xml: 'XML',
  nginx: 'Nginx',
  apache: 'Apache',
  dockerfile: 'Dockerfile',
  go: 'Go',
  rs: 'Rust',
  rust: 'Rust',
  rb: 'Ruby',
  php: 'PHP',
  java: 'Java',
  kt: 'Kotlin',
  swift: 'Swift',
  cs: 'C#',
  c: 'C',
  cpp: 'C++',
  env: 'Env',
  ini: 'INI',
  toml: 'TOML',
  graphql: 'GraphQL',
  prisma: 'Prisma',
  diff: 'Diff',
};

function extractPlainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractPlainText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

function decorateTextString(text: string, keyPrefix: string): ReactNode {
  if (!text) return text;
  if (!text.includes('==') && !text.includes('[')) return text;

  const parts = text.split(INLINE_DECORATION_REGEX);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('==') && part.endsWith('==') && part.length > 4) {
      return (
        <mark key={`${keyPrefix}-hl-${idx}`} className="zyro-highlight">
          {part.slice(2, -2)}
        </mark>
      );
    }
    if (part.startsWith('[') && part.endsWith(']')) {
      const inner = part.slice(1, -1).trim();
      const cls = BADGE_CLASS_MAP[inner.toLowerCase()] ?? BADGE_CLASS_MAP[inner];
      if (cls) {
        return (
          <span key={`${keyPrefix}-bdg-${idx}`} className={cls}>
            {inner}
          </span>
        );
      }
    }
    return part;
  });
}

function decorateInlineChildren(node: ReactNode, keyPrefix = 'n'): ReactNode {
  return Children.map(node, (child, index) => {
    const childKey = `${keyPrefix}-${index}`;
    if (typeof child === 'string') {
      return decorateTextString(child, childKey);
    }
    if (!isValidElement(child)) {
      return child;
    }

    const element = child as ReactElement<{ children?: ReactNode; className?: string }>;
    const tag = typeof element.type === 'string' ? element.type : '';
    const cls = typeof element.props.className === 'string' ? element.props.className : '';

    // Only recurse into plain text-bearing HTML tags; never mutate custom components
    // (such as `code`, `pre`, `CodeBlockCard`, `a`) or KaTeX math / already-decorated nodes.
    const isPlainTextTag =
      tag === 'span' ||
      tag === 'strong' ||
      tag === 'em' ||
      tag === 'b' ||
      tag === 'i' ||
      tag === 'del' ||
      tag === 's';
    if (
      !isPlainTextTag ||
      cls.includes('katex') ||
      cls.includes('zyro-badge') ||
      cls.includes('zyro-highlight')
    ) {
      return child;
    }

    if (element.props.children === undefined) {
      return child;
    }

    return cloneElement(
      element,
      undefined,
      decorateInlineChildren(element.props.children, childKey)
    );
  });
}

function stripCalloutMarker(children: ReactNode): ReactNode {
  let stripped = false;

  const stripFirstText = (node: ReactNode): ReactNode => {
    return Children.map(node, (child) => {
      if (stripped) return child;
      if (typeof child === 'string') {
        if (!child.trim()) return child;
        if (CALLOUT_PREFIX_REGEX.test(child)) {
          stripped = true;
          return child.replace(CALLOUT_PREFIX_REGEX, '');
        }
        stripped = true;
        return child;
      }
      if (isValidElement(child)) {
        const el = child as ReactElement<{ children?: ReactNode }>;
        if (el.props.children !== undefined) {
          return cloneElement(el, undefined, stripFirstText(el.props.children));
        }
      }
      return child;
    });
  };

  return stripFirstText(children);
}

function detectBadgeToneFromNode(node: ReactNode): ReturnType<typeof detectCalloutTone> {
  const arr = Children.toArray(node);
  for (const child of arr) {
    if (typeof child === 'string' && !child.trim()) continue;
    if (!isValidElement(child)) return null;
    const el = child as ReactElement<{ className?: string; children?: ReactNode }>;
    const cls = typeof el.props.className === 'string' ? el.props.className : '';
    if (cls.includes('zyro-badge-critical') || cls.includes('zyro-badge-high')) return 'critical';
    if (cls.includes('zyro-badge-medium')) return 'warning';
    if (cls.includes('zyro-badge-safe')) return 'safe';
    if (cls.includes('zyro-badge-low')) return 'info';
    if (cls.includes('zyro-badge-key')) return 'tip';
    if (el.type === 'p' || el.type === 'span' || el.type === 'strong') {
      return detectBadgeToneFromNode(el.props.children);
    }
    return null;
  }
  return null;
}

function detectRawCodeLanguage(children: ReactNode): string {
  const arr = Children.toArray(children);
  for (const child of arr) {
    if (!isValidElement(child)) continue;
    const props = child.props as { className?: string };
    const match = /language-([a-z0-9_+-]+)/i.exec(props.className ?? '');
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
  }
  return '';
}

function CodeBlockCard({
  children,
  securityContext = false,
}: {
  children: ReactNode;
  securityContext?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('code');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const rawLang = detectRawCodeLanguage(children);
  const language = rawLang ? (LANGUAGE_LABELS[rawLang] ?? rawLang.toUpperCase()) : 'Code';
  const rawCode = extractPlainText(children).replace(/\n$/, '');
  const theme = detectCodeTheme(rawCode, rawLang, securityContext);
  const lines = tokenizeCodeLines(rawCode, rawLang);
  const canPreview = isPreviewableWebCode(rawLang, rawCode);
  const previewSrcDoc = canPreview && (viewMode === 'preview' || fullscreenOpen)
    ? buildPreviewDocument(rawLang, rawCode)
    : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    const ext = rawLang === 'svg' ? 'svg' : 'html';
    const mime = ext === 'svg' ? 'image/svg+xml;charset=utf-8' : 'text/html;charset=utf-8';
    const content = ext === 'svg' ? rawCode : buildPreviewDocument(rawLang, rawCode);
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = ext === 'svg' ? 'zyroai-artwork.svg' : 'index.html';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const editorClass =
    theme === 'security'
      ? 'zyro-editor zyro-editor-security'
      : theme === 'vulnerable'
        ? 'zyro-editor zyro-editor-vulnerable'
        : 'zyro-editor';

  return (
    <>
      <div className={editorClass} data-code-theme={theme}>
        <div className="zyro-editor-bar flex-wrap gap-y-1.5">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-hidden">
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-hidden="true">
              <span className="zyro-dot bg-[#FF5F57]" />
              <span className="zyro-dot bg-[#FEBC2E]" />
              <span className="zyro-dot bg-[#28C840]" />
            </div>
            <span className="inline-flex items-center rounded-md bg-white/14 border border-white/22 px-1.5 sm:px-2 py-0.5 text-[0.65rem] sm:text-[0.68rem] font-bold tracking-wide text-[#F0F9FF] shrink-0">
              {language}
            </span>
            {theme === 'security' && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/25 border border-[#6EE7B7]/65 px-1.5 sm:px-2 py-0.5 text-[0.62rem] sm:text-[0.66rem] font-extrabold tracking-wider text-[#A7F3D0] shrink-0"
                title="Hardened security code"
              >
                <ShieldCheck className="w-3 h-3 text-[#4ADE80]" aria-hidden="true" />
                <span className="hidden sm:inline">HARDENED</span>
                <span className="sm:hidden">SAFE</span>
              </span>
            )}
            {theme === 'vulnerable' && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-[#F43F5E]/28 border border-[#FDA4AF]/65 px-1.5 sm:px-2 py-0.5 text-[0.62rem] sm:text-[0.66rem] font-extrabold tracking-wider text-[#FFE4E6] shrink-0"
                title="Vulnerable pattern — do not deploy"
              >
                <ShieldAlert className="w-3 h-3 text-[#FB7185]" aria-hidden="true" />
                <span>RISK</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canPreview && (
              <>
                <button
                  type="button"
                  onClick={() => setViewMode((prev) => (prev === 'preview' ? 'code' : 'preview'))}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1 text-[0.68rem] sm:text-[0.72rem] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === 'preview'
                      ? 'bg-[#58CC02] border-[#8ED94A] text-white'
                      : 'bg-white/16 hover:bg-white/26 border-white/28 text-white'
                  }`}
                >
                  {viewMode === 'preview' ? (
                    <>
                      <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Code</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live Preview</span>
                    </>
                  )}
                </button>
                {viewMode === 'preview' && (
                  <button
                    type="button"
                    onClick={() => setViewport((prev) => (prev === 'desktop' ? 'mobile' : 'desktop'))}
                    aria-label={viewport === 'desktop' ? 'Switch to mobile preview' : 'Switch to desktop preview'}
                    title={viewport === 'desktop' ? 'Mobile view' : 'Desktop view'}
                    className="inline-flex items-center justify-center rounded-lg bg-white/12 hover:bg-white/22 border border-white/22 p-1 text-[#F0F9FF] cursor-pointer"
                  >
                    {viewport === 'desktop' ? (
                      <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  aria-label="Open fullscreen website preview"
                  title="Fullscreen preview"
                  className="inline-flex items-center justify-center rounded-lg bg-white/12 hover:bg-white/22 border border-white/22 p-1 text-[#F0F9FF] cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label={`Download ${rawLang === 'svg' ? 'SVG' : 'HTML file'}`}
                  title={rawLang === 'svg' ? 'Download SVG' : 'Download index.html'}
                  className="inline-flex items-center justify-center rounded-lg bg-white/12 hover:bg-white/22 border border-white/22 p-1 text-[#F0F9FF] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? 'Code copied' : 'Copy code'}
              className="inline-flex items-center gap-1 rounded-lg bg-white/12 hover:bg-white/22 border border-white/22 px-2 sm:px-2.5 py-1 text-[0.68rem] sm:text-[0.72rem] font-semibold text-[#F0F9FF] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#4ADE80]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className={theme !== 'default' || canPreview ? 'hidden sm:inline' : ''}>
                {copied ? 'Copied' : 'Copy'}
              </span>
            </button>
          </div>
        </div>

        {canPreview && viewMode === 'preview' ? (
          <div className="bg-[#EEF2F6] p-2 sm:p-3 flex justify-center">
            <div
              className={`bg-white rounded-xl overflow-hidden shadow-md border border-[#CBD5E1] transition-all duration-200 ${
                viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
              }`}
            >
              <iframe
                title="ZYROAI Live Website Preview"
                sandbox="allow-scripts allow-forms"
                srcDoc={previewSrcDoc}
                className="w-full h-[460px] sm:h-[520px] border-0 bg-white block"
              />
            </div>
          </div>
        ) : (
          <div className="zyro-editor-scroll">
            <pre className="zyro-code-pre">
              <code className={rawLang ? `language-${rawLang}` : undefined}>
                <span className="zyro-editor-table">
                  {lines.map((lineTokens, lineIdx) => (
                    <span key={lineIdx} className="zyro-editor-row">
                      <span className="zyro-editor-ln" aria-hidden="true">
                        {lineIdx + 1}
                      </span>
                      <span className="zyro-editor-code">
                        {lineTokens.length === 0
                          ? '\u200B'
                          : lineTokens.map((tok, tokIdx) => (
                          <span key={tokIdx} className={`zyro-tok-${tok.type}`}>
                            {tok.value}
                          </span>
                        ))}
                  </span>
                </span>
              ))}
            </span>
          </code>
        </pre>
      </div>
        )}
      </div>

      {canPreview && fullscreenOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/70 flex flex-col p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen website preview"
          onClick={() => setFullscreenOpen(false)}
        >
          <div
            className="flex-1 min-h-0 flex flex-col bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#CBD5E1]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-12 shrink-0 px-3 sm:px-4 bg-[#0F172A] text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[0.82rem] font-bold truncate">
                  ZYROAI Website Preview ({language})
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  aria-label="Desktop preview"
                  className={`h-8 px-2.5 rounded-lg text-[0.75rem] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    viewport === 'desktop' ? 'bg-[#58CC02] text-white' : 'bg-white/12 text-[#E2E8F0] hover:bg-white/20'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  aria-label="Mobile preview"
                  className={`h-8 px-2.5 rounded-lg text-[0.75rem] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    viewport === 'mobile' ? 'bg-[#58CC02] text-white' : 'bg-white/12 text-[#E2E8F0] hover:bg-white/20'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Mobile</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="h-8 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-[0.75rem] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label="Close fullscreen preview"
                  className="w-8 h-8 rounded-lg bg-white/12 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 bg-[#E2E8F0] p-2 sm:p-4 flex justify-center overflow-auto">
              <div
                className={`h-full bg-white rounded-xl overflow-hidden shadow-xl border border-[#CBD5E1] transition-all duration-200 ${
                  viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                }`}
              >
                <iframe
                  title="ZYROAI Fullscreen Website Preview"
                  sandbox="allow-scripts allow-forms"
                  srcDoc={previewSrcDoc}
                  className="w-full h-full border-0 bg-white block"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function MathMarkdown({
  content,
  className = '',
  inline = false,
  securityContext = false,
}: MathMarkdownProps) {
  if (!content) return null;

  const safeContent = sanitizeMathKhmerOverlap(content);
  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper className={`${inline ? '' : 'study-prose'} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [
            rehypeKatex,
            { strict: false, trust: false, throwOnError: false, errorColor: '#374151', output: 'html' },
          ],
        ]}
        components={{
          p: ({ children }) =>
            inline ? (
              <span>{decorateInlineChildren(children, 'sp')}</span>
            ) : (
              <p>{decorateInlineChildren(children, 'p')}</p>
            ),
          li: ({ children }) => <li>{decorateInlineChildren(children, 'li')}</li>,
          h2: ({ children }) => <h2>{decorateInlineChildren(children, 'h2')}</h2>,
          h3: ({ children }) => <h3>{decorateInlineChildren(children, 'h3')}</h3>,
          h4: ({ children }) => <h4>{decorateInlineChildren(children, 'h4')}</h4>,
          td: ({ children }) => <td>{decorateInlineChildren(children, 'td')}</td>,
          th: ({ children }) => <th>{decorateInlineChildren(children, 'th')}</th>,
          strong: ({ children }) => <strong>{decorateInlineChildren(children, 'st')}</strong>,
          em: ({ children }) => <em>{decorateInlineChildren(children, 'em')}</em>,
          pre: ({ children }) => (
            <CodeBlockCard securityContext={securityContext}>{children}</CodeBlockCard>
          ),
          code: ({ className: codeClassName, children, ...props }) => {
            const isFenced = Boolean(codeClassName && /language-/i.test(codeClassName));
            if (!isFenced) {
              const raw = extractPlainText(children).trim();
              if (raw.startsWith('[') && raw.endsWith(']')) {
                const inner = raw.slice(1, -1).trim();
                const badgeCls = BADGE_CLASS_MAP[inner.toLowerCase()] ?? BADGE_CLASS_MAP[inner];
                if (badgeCls) {
                  return <span className={badgeCls}>{inner}</span>;
                }
              }
            }
            return (
              <code className={codeClassName} {...props}>
                {children}
              </code>
            );
          },
          a: ({ href, children, ...props }) => {
            const safe = href ? sanitizeSafeUrl(href) : null;
            if (!safe) {
              return <span>{children}</span>;
            }
            return (
              <a href={safe} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => {
            const tone =
              detectCalloutTone(extractPlainText(children)) ?? detectBadgeToneFromNode(children);
            const cleaned = tone ? stripCalloutMarker(children) : children;
            if (tone === 'critical') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[#7F1D1D] shadow-[0_3px_0_#FECACA]">
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{cleaned}</div>
                </div>
              );
            }
            if (tone === 'warning') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-[#78350F] shadow-[0_3px_0_#FDE68A]">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{cleaned}</div>
                </div>
              );
            }
            if (tone === 'safe') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#6EE7B7] bg-[#ECFDF5] px-4 py-3 text-[#065F46] shadow-[0_3px_0_#A7F3D0]">
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#059669]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{cleaned}</div>
                </div>
              );
            }
            if (tone === 'info') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-4 py-3 text-[#0C4A6E] shadow-[0_3px_0_#BAE6FD]">
                  <Info className="w-5 h-5 shrink-0 mt-0.5 text-[#0284C7]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{cleaned}</div>
                </div>
              );
            }
            if (tone === 'tip') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#B6E786] bg-[#F2FCE8] px-4 py-3 text-[#286200] shadow-[0_3px_0_#C2EBA0]">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#46A302]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{cleaned}</div>
                </div>
              );
            }
            return <blockquote>{children}</blockquote>;
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-3">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {safeContent}
      </ReactMarkdown>
    </Wrapper>
  );
}
