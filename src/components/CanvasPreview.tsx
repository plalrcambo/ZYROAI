import { useState } from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';
import { ensureFullHtmlDocument } from '../utils/canvasHelper';
import { HdRingSpinner } from './ThinkingBanner';

interface CanvasPreviewProps {
  html: string | null;
  title?: string;
  isStreaming: boolean;
  onClose: () => void;
}

export function CanvasPreview({
  html,
  title = 'Canvas Live Preview',
  isStreaming,
  onClose,
}: CanvasPreviewProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  const safeDoc = html ? ensureFullHtmlDocument(html) : '';

  const handleDownload = () => {
    if (!safeDoc) return;
    const blob = new Blob([safeDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zyroai-website.html';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Canvas live website preview"
      className="fixed inset-0 z-50 lg:static lg:z-auto lg:w-[48%] lg:min-w-[420px] xl:min-w-[500px] h-full flex flex-col bg-[#F6FCEF] border-l-2 border-[#E5E7EB] shadow-2xl lg:shadow-none"
    >
      {/* Toolbar with Liquid Glass segmented controls */}
      <div className="h-[64px] shrink-0 px-3 sm:px-4 flex items-center justify-between gap-2 border-b-2 border-[#E5E7EB] bg-white/90 backdrop-blur-md">
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.96rem] font-extrabold gradient-text-orange-red truncate">
            {title}
          </h2>
        </div>

        <div className="glass-pill-bar flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            aria-pressed={viewport === 'desktop'}
            aria-label="Desktop view"
            className={`${
              viewport === 'desktop'
                ? 'btn-liquid-glass-active'
                : 'text-[#374151] hover:bg-white/60'
            } w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors`}
          >
            <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            aria-pressed={viewport === 'mobile'}
            aria-label="Mobile view"
            className={`${
              viewport === 'mobile'
                ? 'btn-liquid-glass-active'
                : 'text-[#374151] hover:bg-white/60'
            } w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors`}
          >
            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!safeDoc}
            className="h-8 px-3 rounded-full text-[0.76rem] font-semibold text-[#1F2937] hover:bg-white/70 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Canvas"
            className="w-8 h-8 rounded-full text-[#374151] hover:bg-white/70 inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Sandboxed Live Preview Surface */}
      <div className="flex-1 min-h-0 overflow-auto p-3 sm:p-4 flex justify-center items-stretch bg-[#EEF7E8]">
        {safeDoc ? (
          <div
            className={`h-full min-h-[360px] bg-white rounded-2xl border-2 border-[#D5E6C8] shadow-md overflow-hidden transition-[width] duration-200 ${
              viewport === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
            }`}
          >
            <iframe
              title="ZYROAI Canvas live preview"
              srcDoc={safeDoc}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : (
          <div className="w-full h-full min-h-[280px] rounded-2xl border-2 border-dashed border-[#A6DE74] bg-white/85 flex flex-col items-center justify-center text-center px-6 gap-3">
            {isStreaming ? (
              <>
                <HdRingSpinner size={34} strokeWidth={3.6} />
                <p className="text-[0.95rem] font-bold text-[#3B8700]">
                  Building your live website…
                </p>
                <p className="text-[0.84rem] text-[#6B7280] max-w-sm leading-[1.55]">
                  Your interactive website will appear right here as soon as it is ready.
                </p>
              </>
            ) : (
              <>
                <p className="text-[1rem] font-extrabold gradient-text-orange-red">
                  Canvas Live Studio
                </p>
                <p className="text-[0.86rem] text-[#4B5563] max-w-sm leading-[1.6]">
                  Describe the website you want to build or attach a reference file — the live result will render right here.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
