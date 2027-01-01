import type { UiLang } from '../utils/i18n';

interface FlagProps {
  className?: string;
}

export function CambodiaFlag({ className = 'w-5 h-3.5' }: FlagProps) {
  return (
    <svg
      viewBox="0 0 28 20"
      className={`${className} rounded-[3px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.18)]`}
      aria-hidden="true"
    >
      {/* Top & bottom royal blue bands */}
      <rect width="28" height="20" fill="#032EA1" />
      {/* Center crimson band */}
      <rect y="5" width="28" height="10" fill="#E00025" />
      {/* Crisp simplified Angkor Wat temple silhouette */}
      <g fill="#FFFFFF">
        {/* Base platform */}
        <rect x="8.2" y="13" width="11.6" height="1" rx="0.2" />
        <rect x="9.1" y="11.8" width="9.8" height="1.2" rx="0.2" />
        {/* Main gallery */}
        <rect x="10" y="9.8" width="8" height="2" rx="0.2" />
        {/* Left tower */}
        <path d="M10.4 9.8 L11 7.6 L11.6 9.8 Z" />
        {/* Center taller tower */}
        <path d="M12.9 9.8 L14 6.2 L15.1 9.8 Z" />
        {/* Right tower */}
        <path d="M16.4 9.8 L17 7.6 L17.6 9.8 Z" />
      </g>
    </svg>
  );
}

export function UsFlag({ className = 'w-5 h-3.5' }: FlagProps) {
  return (
    <svg
      viewBox="0 0 28 20"
      className={`${className} rounded-[3px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.18)]`}
      aria-hidden="true"
    >
      <rect width="28" height="20" fill="#FFFFFF" />
      <g fill="#B22234">
        <rect y="0" width="28" height="1.54" />
        <rect y="3.08" width="28" height="1.54" />
        <rect y="6.16" width="28" height="1.54" />
        <rect y="9.24" width="28" height="1.54" />
        <rect y="12.32" width="28" height="1.54" />
        <rect y="15.4" width="28" height="1.54" />
        <rect y="18.46" width="28" height="1.54" />
      </g>
      <rect width="12" height="10.78" fill="#3C3B6E" />
      <g fill="#FFFFFF">
        <circle cx="2.2" cy="2.1" r="0.65" />
        <circle cx="5.2" cy="2.1" r="0.65" />
        <circle cx="8.2" cy="2.1" r="0.65" />
        <circle cx="10.4" cy="2.1" r="0.55" />
        <circle cx="3.7" cy="4.2" r="0.65" />
        <circle cx="6.7" cy="4.2" r="0.65" />
        <circle cx="9.7" cy="4.2" r="0.6" />
        <circle cx="2.2" cy="6.4" r="0.65" />
        <circle cx="5.2" cy="6.4" r="0.65" />
        <circle cx="8.2" cy="6.4" r="0.65" />
        <circle cx="10.4" cy="6.4" r="0.55" />
        <circle cx="3.7" cy="8.5" r="0.65" />
        <circle cx="6.7" cy="8.5" r="0.65" />
        <circle cx="9.7" cy="8.5" r="0.6" />
      </g>
    </svg>
  );
}

interface LanguageToggleButtonProps {
  lang: UiLang;
  onToggle: (nextLang: UiLang) => void;
  showLabel?: boolean;
  className?: string;
}

export function LanguageToggleButton({
  lang,
  onToggle,
  showLabel = true,
  className = '',
}: LanguageToggleButtonProps) {
  const nextLang: UiLang = lang === 'en' ? 'km' : 'en';
  const ariaLabel =
    lang === 'en' ? 'Switch language to Khmer (ភាសាខ្មែរ)' : 'Switch language to English';

  return (
    <button
      type="button"
      onClick={() => onToggle(nextLang)}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`inline-flex items-center gap-1 sm:gap-1.5 h-7 sm:h-9 px-2 sm:px-2.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 hover:border-slate-300 text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0A6CFF] ${className}`}
    >
      {lang === 'km' ? (
        <CambodiaFlag className="w-4 h-3 sm:w-5 sm:h-3.5" />
      ) : (
        <UsFlag className="w-4 h-3 sm:w-5 sm:h-3.5" />
      )}
      {showLabel && (
        <span className="text-[0.82rem] sm:text-[0.8rem] font-semibold leading-none">
          {lang === 'km' ? 'ខ្មែរ' : 'EN'}
        </span>
      )}
    </button>
  );
}
