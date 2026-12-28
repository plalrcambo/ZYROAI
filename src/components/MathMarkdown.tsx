import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { sanitizeSafeUrl } from '../utils/solutionParser';
import { detectCalloutTone } from '../utils/textQuality';
import { sanitizeMathKhmerOverlap } from '../utils/tutorFlow';

interface MathMarkdownProps {
  content: string;
  className?: string;
  inline?: boolean;
}

function extractPlainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractPlainText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

export function MathMarkdown({ content, className = '', inline = false }: MathMarkdownProps) {
  if (!content) return null;

  const safeContent = sanitizeMathKhmerOverlap(content);
  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper className={`${inline ? '' : 'study-prose'} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: false, trust: false, output: 'html' }]]}
        components={{
          p: ({ children }) => (inline ? <span>{children}</span> : <p>{children}</p>),
          a: ({ href, children, ...props }) => {
            const safe = href ? sanitizeSafeUrl(href) : null;
            if (!safe) {
              return <span>{children}</span>;
            }
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                {...props}
              >
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => {
            const tone = detectCalloutTone(extractPlainText(children));
            if (tone === 'warning') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-[#78350F] shadow-[0_3px_0_#FDE68A]">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{children}</div>
                </div>
              );
            }
            if (tone === 'info') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-4 py-3 text-[#0C4A6E] shadow-[0_3px_0_#BAE6FD]">
                  <Info className="w-5 h-5 shrink-0 mt-0.5 text-[#0284C7]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{children}</div>
                </div>
              );
            }
            if (tone === 'tip') {
              return (
                <div className="my-3.5 flex items-start gap-2.5 rounded-2xl border-2 border-[#B6E786] bg-[#F2FCE8] px-4 py-3 text-[#286200] shadow-[0_3px_0_#C2EBA0]">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#46A302]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 [&>p]:mb-0">{children}</div>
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
