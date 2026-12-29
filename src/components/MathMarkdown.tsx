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
  Copy,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { sanitizeSafeUrl } from '../utils/solutionParser';
import { detectCalloutTone } from '../utils/textQuality';
import { sanitizeMathKhmerOverlap } from '../utils/tutorFlow';

interface MathMarkdownProps {
  content: string;
  className?: string;
  inline?: boolean;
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

function detectCodeLanguage(children: ReactNode): string {
  const arr = Children.toArray(children);
  for (const child of arr) {
    if (!isValidElement(child)) continue;
    const props = child.props as { className?: string };
    const match = /language-([a-z0-9_+-]+)/i.exec(props.className ?? '');
    if (match?.[1]) {
      const raw = match[1].toLowerCase();
      return LANGUAGE_LABELS[raw] ?? raw.toUpperCase();
    }
  }
  return 'Code';
}

function CodeBlockCard({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const language = detectCodeLanguage(children);

  const handleCopy = async () => {
    try {
      const raw = extractPlainText(children).replace(/\n$/, '');
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-3.5 rounded-2xl overflow-hidden border border-[#1E293B] bg-[#0F172A] shadow-[0_6px_18px_-8px_rgba(15,23,42,0.45)] max-w-full">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#1E293B] border-b border-white/10">
        <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-0.5 text-[0.7rem] font-bold tracking-wide text-[#BAE6FD]">
          {language}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code'}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[0.72rem] font-semibold text-[#E2E8F0] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="zyro-code-pre">{children}</pre>
    </div>
  );
}

export function MathMarkdown({ content, className = '', inline = false }: MathMarkdownProps) {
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
          pre: ({ children }) => <CodeBlockCard>{children}</CodeBlockCard>,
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
