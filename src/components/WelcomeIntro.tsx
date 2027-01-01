import { useState } from 'react';
import mascotCodeBuilder from '../assets/images/mascot_code_builder_1798779543633.jpg';
import mascotImageStudio from '../assets/images/mascot_image_studio_1798779544022.jpg';
import mascotWritingStudio from '../assets/images/mascot_writing_studio_1798779543476.jpg';
import mascotQuizTutor from '../assets/images/mascot_quiz_tutor_1798779544709.jpg';
import mascotTranslateData from '../assets/images/mascot_translate_data_1798779545042.jpg';
import mascotSecurityShield from '../assets/images/mascot_security_shield_1798779545107.jpg';
import { ZyroLogo } from './ZyroLogo';
import { LanguageToggleButton } from './FlagIcons';
import { PRO_PLANS } from '../utils/plans';
import { WELCOME_COPY, type UiLang } from '../utils/i18n';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Code2,
  Globe2,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Monitor,
  PenLine,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';

interface WelcomeIntroProps {
  lang: UiLang;
  onChangeLang: (lang: UiLang) => void;
  userEmail?: string | null;
  onStartChat: () => void;
  onStartCode: () => void;
  onOpenAuth?: () => void;
  onOpenUpgrade?: () => void;
}

type PreviewTabId = 'overview' | 'code' | 'images' | 'writing' | 'quiz' | 'security';

const FEATURE_VISUALS: Record<
  string,
  {
    mascotSrc: string;
    backdropClass: string;
    accentTextClass: string;
    actionType: 'chat' | 'code';
  }
> = {
  'code-web': {
    mascotSrc: mascotCodeBuilder,
    backdropClass: 'bg-[#F2FBF6]',
    accentTextClass: 'text-[#057A55]',
    actionType: 'code',
  },
  'image-studio': {
    mascotSrc: mascotImageStudio,
    backdropClass: 'bg-[#F0F8FF]',
    accentTextClass: 'text-[#0369A1]',
    actionType: 'chat',
  },
  'writing-studio': {
    mascotSrc: mascotWritingStudio,
    backdropClass: 'bg-[#F6F3FF]',
    accentTextClass: 'text-[#6D28D9]',
    actionType: 'chat',
  },
  'quiz-tutor': {
    mascotSrc: mascotQuizTutor,
    backdropClass: 'bg-[#FFF9EE]',
    accentTextClass: 'text-[#B45309]',
    actionType: 'chat',
  },
  'translate-data': {
    mascotSrc: mascotTranslateData,
    backdropClass: 'bg-[#EFFAFC]',
    accentTextClass: 'text-[#0E7490]',
    actionType: 'chat',
  },
  'security-shield': {
    mascotSrc: mascotSecurityShield,
    backdropClass: 'bg-[#F0FBF4]',
    accentTextClass: 'text-[#047857]',
    actionType: 'chat',
  },
};

const CAP_BARS = [
  { pct: 'w-full', color: 'bg-[#0A6CFF]' },
  { pct: 'w-[92%]', color: 'bg-[#0EA5E9]' },
  { pct: 'w-[96%]', color: 'bg-[#10B981]' },
  { pct: 'w-[88%]', color: 'bg-[#F59E0B]' },
  { pct: 'w-[90%]', color: 'bg-[#059669]' },
] as const;

export function WelcomeIntro({
  lang,
  onChangeLang,
  userEmail = null,
  onStartChat,
  onStartCode,
  onOpenAuth,
  onOpenUpgrade,
}: WelcomeIntroProps) {
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('overview');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [demoCardIdx, setDemoCardIdx] = useState(0);
  const [demoCardFlipped, setDemoCardFlipped] = useState(false);

  const t = WELCOME_COPY[lang];

  const previewTabs: readonly {
    id: PreviewTabId;
    label: string;
    count?: string;
    icon: typeof LayoutGrid;
  }[] = [
    { id: 'overview', label: t.previewTabs.overview.label, icon: LayoutGrid },
    {
      id: 'code',
      label: t.previewTabs.code.label,
      count: t.previewTabs.code.count,
      icon: Code2,
    },
    {
      id: 'images',
      label: t.previewTabs.images.label,
      count: t.previewTabs.images.count,
      icon: ImageIcon,
    },
    { id: 'writing', label: t.previewTabs.writing.label, icon: PenLine },
    {
      id: 'quiz',
      label: t.previewTabs.quiz.label,
      count: t.previewTabs.quiz.count,
      icon: BookOpenCheck,
    },
    {
      id: 'security',
      label: t.previewTabs.security.label,
      count: t.previewTabs.security.count,
      icon: ShieldCheck,
    },
  ];

  const handleFeatureAction = (actionType: 'chat' | 'code') => {
    if (actionType === 'code') {
      onStartCode();
    } else {
      onStartChat();
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-editorial-grid text-[#0F172A] flex flex-col overflow-x-clip">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 h-[44px] sm:h-[68px] flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0A6CFF] rounded-lg"
            aria-label="ZYROAI Home"
          >
            <ZyroLogo size="lg" />
          </a>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav
            className="hidden md:flex items-center gap-7 text-[0.9rem] font-medium text-slate-600"
            aria-label="Primary navigation"
          >
            <a
              href="#preview"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {t.navPreview}
            </a>
            <a
              href="#features"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {t.navFeatures}
            </a>
            <a
              href="#pricing"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {t.navPricing}
            </a>
            {userEmail ? (
              onOpenAuth ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-slate-600 hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 max-w-[150px] truncate cursor-pointer"
                >
                  {userEmail.split('@')[0]}
                </button>
              ) : (
                <span className="text-slate-500 whitespace-nowrap shrink-0 max-w-[140px] truncate">
                  {userEmail.split('@')[0]}
                </span>
              )
            ) : (
              onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.navSignIn}
                </button>
              )
            )}
          </nav>

          {/* Zone 3: Language Flag Toggle + Signed-in chip (mobile) + Single Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {userEmail && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                aria-label={userEmail}
                title={userEmail}
                className="md:hidden h-7 px-2 rounded-full border border-slate-200 bg-white text-[0.72rem] font-semibold text-slate-700 inline-flex items-center gap-1 max-w-[84px] truncate cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" aria-hidden="true" />
                <span className="truncate">{userEmail.split('@')[0]}</span>
              </button>
            )}
            <LanguageToggleButton
              lang={lang}
              onToggle={onChangeLang}
              className="h-7 sm:h-9 px-2 sm:px-2.5 text-[0.8rem]"
            />
            <button
              type="button"
              onClick={onStartChat}
              className="btn-zyro-blue h-7 sm:h-10 px-2.5 sm:px-5 rounded-full text-[0.8rem] sm:text-[0.88rem] inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="hidden sm:inline">{t.navOpenChat}</span>
              <span className="sm:hidden">{lang === 'km' ? 'ចាប់ផ្ដើម' : 'Chat'}</span>
              <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">
        {/* Framed Editorial Center Column with Dashed Vertical Architectural Guides */}
        <div className="relative max-w-[1160px] mx-auto border-x border-dashed border-slate-200/90">
          {/* Hero Section */}
          <section className="px-3 sm:px-10 pt-5 pb-5 sm:pt-20 sm:pb-16 text-center">
            <h1 className="mx-auto max-w-[840px] text-[clamp(1.42rem,4.7vw,3.65rem)] font-extrabold leading-[1.24] sm:leading-[1.18] tracking-[-0.03em] text-[#0F172A] [text-wrap:balance]">
              {t.heroLine1}
              <span className="bg-gradient-to-r from-[#0A6CFF] via-[#0284C7] to-[#059669] bg-clip-text text-transparent">
                {t.heroHighlight}
              </span>
            </h1>

            <p className="mx-auto mt-2.5 sm:mt-5 max-w-[620px] text-[0.86rem] sm:text-[1.08rem] leading-[1.6] sm:leading-[1.75] text-slate-600">
              {t.heroDesc}
            </p>

            {/* Dual Centered Action Buttons (side-by-side on mobile!) */}
            <div className="mt-4 sm:mt-8 flex flex-row items-center justify-center gap-2 sm:gap-3.5">
              <button
                type="button"
                onClick={onStartChat}
                className="btn-zyro-blue h-9 sm:h-12 px-3 sm:px-7 rounded-xl text-[0.82rem] sm:text-[0.95rem] inline-flex items-center justify-center gap-1 sm:gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span>{t.ctaPrimary}</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartCode}
                className="h-9 sm:h-12 px-3 sm:px-6 rounded-xl bg-white border border-slate-200 text-[#0F172A] text-[0.82rem] sm:text-[0.94rem] font-semibold inline-flex items-center justify-center gap-1 sm:gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A6CFF] shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.ctaSecondary}</span>
                <span className="sm:hidden">{lang === 'km' ? 'សរសេរកូដ & វេប' : 'Code & Web'}</span>
              </button>
            </div>

            {/* Quiet Unboxed Metadata Line */}
            <div className="mt-3 sm:mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[0.76rem] sm:text-[0.8rem] text-slate-500">
              <span>{t.trustItems[0]}</span>
              <span aria-hidden="true">·</span>
              <span>{t.trustItems[1]}</span>
              <span aria-hidden="true">·</span>
              <span>{t.trustItems[2]}</span>
            </div>
          </section>

          {/* Architectural Dashed Seam with Tiny Corner Anchor Squares */}
          <div className="relative border-t border-dashed border-slate-200/90" aria-hidden="true">
            <span className="hidden sm:block absolute -top-1 -left-1 w-2 h-2 bg-white border border-slate-300" />
            <span className="hidden sm:block absolute -top-1 -right-1 w-2 h-2 bg-white border border-slate-300" />
          </div>

          {/* Interactive Framed Workspace Preview */}
          <section
            id="preview"
            aria-label={t.previewSubtitle}
            className="relative px-2.5 sm:px-10 py-6 sm:py-14"
          >
            {/* Subtle Desktop Margin Annotation */}
            <div
              className="hidden xl:flex flex-col items-start gap-1 absolute -right-[130px] top-16 text-slate-500 pointer-events-none select-none"
              aria-hidden="true"
            >
              <span className="text-[0.74rem] font-medium leading-snug italic w-[116px]">
                {t.previewAnnotation}
              </span>
              <svg
                width="44"
                height="30"
                viewBox="0 0 44 30"
                fill="none"
                className="text-slate-400"
              >
                <path
                  d="M41 2C32 18 20 22 4 24"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <path
                  d="M10 18L3.5 24.2L11.5 27.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="rounded-[18px] sm:rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_64px_-22px_rgba(15,23,42,0.12)] overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] min-h-[340px] sm:min-h-[430px]">
                {/* Miniature Workspace Sidebar */}
                <aside className="bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-slate-200/80 p-2.5 sm:p-4 flex flex-col gap-2 sm:gap-3">
                  <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#0A6CFF] text-white text-[0.76rem] font-extrabold flex items-center justify-center shrink-0">
                        Z
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[0.84rem] font-bold text-[#0F172A] truncate">
                          ZYROAI Studio
                        </div>
                        <div className="text-[0.7rem] text-slate-500">{t.previewSubtitle}</div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Mode Tabs */}
                  <div
                    className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0"
                    role="tablist"
                    aria-label={t.previewSubtitle}
                  >
                    {previewTabs.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = previewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setPreviewTab(tab.id)}
                          className={`flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl text-[0.74rem] sm:text-[0.82rem] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)] border border-slate-200/90'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 sm:gap-2">
                            <Icon
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                                isActive ? 'text-[#0A6CFF]' : 'text-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{tab.label}</span>
                          </span>
                          {tab.count && (
                            <span className="hidden lg:inline text-[0.68rem] font-medium text-slate-400 tabular-nums">
                              {tab.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="hidden lg:flex flex-col gap-1.5 mt-auto pt-3 border-t border-slate-200/80 px-1.5 text-[0.75rem] text-slate-500">
                    <span className="font-semibold text-slate-700">{t.previewReadyTitle}</span>
                    <span>{t.previewReadyBody}</span>
                  </div>
                </aside>

                {/* Preview Canvas */}
                <div className="p-3 sm:p-7 flex flex-col gap-3.5 sm:gap-5 bg-white">
                  {/* Top Bar Inside Mockup */}
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-2.5 sm:pb-4 border-b border-slate-100">
                    <div className="text-[0.76rem] sm:text-[0.86rem] text-slate-500">
                      <span>ZYROAI</span>
                      <span className="mx-2 text-slate-300">/</span>
                      <span className="font-semibold text-[#0F172A]">
                        {previewTabs.find((tab) => tab.id === previewTab)?.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {previewTab === 'code' && (
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/70">
                          <button
                            type="button"
                            onClick={() => setPreviewViewport('desktop')}
                            className={`px-2.5 py-1 rounded-md text-[0.74rem] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              previewViewport === 'desktop'
                                ? 'bg-white text-[#0F172A] shadow-xs'
                                : 'text-slate-500 hover:text-[#0F172A]'
                            }`}
                          >
                            <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.previewDesktop}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewViewport('mobile')}
                            className={`px-2.5 py-1 rounded-md text-[0.74rem] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              previewViewport === 'mobile'
                                ? 'bg-white text-[#0F172A] shadow-xs'
                                : 'text-slate-500 hover:text-[#0F172A]'
                            }`}
                          >
                            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.previewMobile}</span>
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={previewTab === 'code' ? onStartCode : onStartChat}
                        className="text-[0.8rem] font-semibold text-[#0A6CFF] hover:text-[#0052D6] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <span>{t.previewOpenLive}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Tab Content */}
                  {previewTab === 'overview' && (
                    <div className="flex flex-col gap-6 flex-1">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                        {t.overviewStats.map((stat) => (
                          <div
                            key={stat.label}
                            className="rounded-xl border border-slate-200/80 bg-[#FAFCFF] p-3.5 sm:p-4"
                          >
                            <div className="text-[0.74rem] font-medium text-slate-500">
                              {stat.label}
                            </div>
                            <div className="mt-1.5 text-[1.45rem] sm:text-[1.6rem] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">
                              {stat.value}
                            </div>
                            <div className="mt-0.5 text-[0.72rem] text-slate-500">{stat.note}</div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-4 flex-1">
                        <div className="rounded-xl border border-slate-200/80 p-4 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[0.86rem] font-bold text-[#0F172A]">
                              {t.overviewCapTitle}
                            </span>
                            <span className="text-[0.74rem] text-slate-500">
                              {t.overviewCapNote}
                            </span>
                          </div>
                          <div className="space-y-2.5 text-[0.82rem] text-slate-600">
                            {t.overviewCaps.map((name, idx) => (
                              <div key={name} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[0.78rem]">
                                  <span className="font-medium text-slate-700">{name}</span>
                                  <Check
                                    className="w-3.5 h-3.5 text-[#059669] shrink-0"
                                    aria-hidden="true"
                                  />
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${CAP_BARS[idx].color} ${CAP_BARS[idx].pct}`}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4">
                          <div>
                            <div className="text-[0.86rem] font-bold text-[#0F172A]">
                              {t.overviewQuickTitle}
                            </div>
                            <p className="mt-1 text-[0.8rem] text-slate-600 leading-relaxed">
                              {t.overviewQuickBody}
                            </p>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              {
                                id: 'code' as const,
                                src: mascotCodeBuilder,
                                label: t.overviewQuickLabels.code,
                                bg: 'bg-[#F2FBF6]',
                              },
                              {
                                id: 'images' as const,
                                src: mascotImageStudio,
                                label: t.overviewQuickLabels.art,
                                bg: 'bg-[#F0F8FF]',
                              },
                              {
                                id: 'security' as const,
                                src: mascotSecurityShield,
                                label: t.overviewQuickLabels.shield,
                                bg: 'bg-[#F0FBF4]',
                              },
                            ].map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setPreviewTab(item.id)}
                                className={`rounded-xl ${item.bg} p-2 flex flex-col items-center gap-1 hover:ring-2 hover:ring-[#0A6CFF]/30 transition-all cursor-pointer`}
                              >
                                <img
                                  src={item.src}
                                  alt={item.label}
                                  referrerPolicy="no-referrer"
                                  className="w-14 h-14 object-cover rounded-xl shadow-[0_4px_12px_-6px_rgba(15,23,42,0.18)] ring-1 ring-white/80"
                                />
                                <span className="text-[0.72rem] font-semibold text-slate-700 truncate max-w-full">
                                  {item.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {previewTab === 'code' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 items-stretch">
                      <div className="rounded-xl bg-[#0F172A] text-slate-100 p-4 font-mono text-[0.76rem] leading-[1.7] overflow-x-auto">
                        <div className="text-slate-400 mb-2 text-[0.72rem]">index.html</div>
                        <pre className="whitespace-pre">{`<section class="hero">
  <h1>${t.codePreviewTitle}</h1>
  <p>${t.codePreviewDesc}</p>
  <button>${t.codePreviewBtn}</button>
</section>`}</pre>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center">
                        <div
                          className={`rounded-xl bg-white border border-slate-200 shadow-sm p-5 transition-all duration-200 ${
                            previewViewport === 'mobile' ? 'w-[220px] text-center' : 'w-full'
                          }`}
                        >
                          <div className="text-[0.72rem] font-semibold text-[#059669]">
                            {t.codePreviewLabel}
                          </div>
                          <h4 className="mt-1.5 text-[1.15rem] font-extrabold text-[#0F172A]">
                            {t.codePreviewTitle}
                          </h4>
                          <p className="mt-1 text-[0.8rem] text-slate-600">{t.codePreviewDesc}</p>
                          <button
                            type="button"
                            onClick={onStartCode}
                            className="mt-4 h-8 px-4 rounded-lg bg-[#0A6CFF] text-white text-[0.76rem] font-semibold cursor-pointer hover:bg-[#0058E6] transition-colors"
                          >
                            {t.codePreviewBtn}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {previewTab === 'images' && (
                    <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-center flex-1">
                      <div className="rounded-2xl bg-[#F0F8FF] p-2 flex items-center justify-center border border-sky-100">
                        <img
                          src={mascotImageStudio}
                          alt={t.features[1].mascotAlt}
                          referrerPolicy="no-referrer"
                          className="w-40 h-40 object-cover rounded-xl"
                        />
                      </div>
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-2 text-[0.82rem] font-semibold text-[#0369A1]">
                            <Wand2 className="w-4 h-4" aria-hidden="true" />
                            <span>{t.imagePreviewKicker}</span>
                          </div>
                          <h4 className="mt-1 text-[1.1rem] font-bold text-[#0F172A]">
                            {t.imagePreviewTitle}
                          </h4>
                          <p className="mt-1.5 text-[0.85rem] text-slate-600 leading-relaxed">
                            {t.imagePreviewBody}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[0.76rem]">
                          {t.imageRatios.map((r) => (
                            <div
                              key={r.ratio}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center"
                            >
                              <div className="font-bold text-[#0F172A] tabular-nums">{r.ratio}</div>
                              <div className="text-slate-500 text-[0.7rem]">{r.use}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {previewTab === 'writing' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 items-stretch">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                        <div className="text-[0.74rem] font-semibold text-slate-500">
                          {t.writingBeforeLabel}
                        </div>
                        <p className="text-[0.86rem] text-slate-600 leading-relaxed">
                          {t.writingBeforeText}
                        </p>
                      </div>
                      <div className="rounded-xl border border-violet-200 bg-[#FAF8FF] p-4 space-y-2">
                        <div className="text-[0.74rem] font-semibold text-[#6D28D9]">
                          {t.writingAfterLabel}
                        </div>
                        <p className="text-[0.86rem] text-[#0F172A] leading-relaxed">
                          {t.writingAfterText}
                        </p>
                      </div>
                    </div>
                  )}

                  {previewTab === 'quiz' && (
                    <div className="flex flex-col items-center justify-center gap-4 flex-1 py-2">
                      <button
                        type="button"
                        onClick={() => setDemoCardFlipped((f) => !f)}
                        className="w-full max-w-[460px] min-h-[168px] rounded-2xl border border-amber-200 bg-[#FFFBF2] p-6 text-center flex flex-col items-center justify-center gap-3 hover:border-amber-300 transition-colors cursor-pointer"
                      >
                        <span className="text-[0.74rem] font-semibold text-[#B45309]">
                          {demoCardFlipped ? t.quizHintBack : t.quizHintFront}
                        </span>
                        <p className="text-[0.98rem] font-semibold text-[#0F172A] leading-relaxed">
                          {demoCardFlipped
                            ? t.quizDemoCards[demoCardIdx].a
                            : t.quizDemoCards[demoCardIdx].q}
                        </p>
                      </button>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDemoCardIdx((idx) => (idx + 1) % t.quizDemoCards.length);
                            setDemoCardFlipped(false);
                          }}
                          className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-[0.8rem] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.quizNextBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {previewTab === 'security' && (
                    <div className="space-y-2.5 flex-1">
                      {t.securityItems.map((row, idx) => (
                        <div
                          key={row.title}
                          className="rounded-xl border border-slate-200/80 px-4 py-3 flex items-start justify-between gap-4"
                        >
                          <div>
                            <div className="text-[0.86rem] font-bold text-[#0F172A]">
                              {row.title}
                            </div>
                            <div className="text-[0.78rem] text-slate-600 mt-0.5">{row.detail}</div>
                          </div>
                          <span
                            className={`text-[0.76rem] font-semibold whitespace-nowrap shrink-0 ${
                              idx === 2 ? 'text-[#0369A1]' : 'text-[#047857]'
                            }`}
                          >
                            {row.level}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Dashed Divider */}
          <div className="relative border-t border-dashed border-slate-200/90" aria-hidden="true">
            <span className="hidden sm:block absolute -top-1 -left-1 w-2 h-2 bg-white border border-slate-300" />
            <span className="hidden sm:block absolute -top-1 -right-1 w-2 h-2 bg-white border border-slate-300" />
          </div>

          {/* 6 Cute Mascots & Expanded Benefits Section */}
          <section id="features" className="px-3 sm:px-10 py-8 sm:py-20">
            <div className="max-w-[700px] mx-auto text-center mb-6 sm:mb-14">
              <div className="inline-flex items-center gap-1.5 text-[0.72rem] sm:text-[0.82rem] font-semibold text-[#0A6CFF]">
                <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                <span>{t.featuresKicker}</span>
              </div>
              <h2 className="mt-1.5 sm:mt-2.5 text-[clamp(1.25rem,3.3vw,2.4rem)] font-extrabold tracking-[-0.03em] leading-[1.2] text-[#0F172A] [text-wrap:balance]">
                {t.featuresHeading}
              </h2>
              <p className="mt-2 sm:mt-3 text-[0.78rem] sm:text-[0.98rem] text-slate-600 leading-[1.55] sm:leading-[1.7]">
                {t.featuresSub}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-7">
              {t.features.map((feature) => {
                const visual = FEATURE_VISUALS[feature.id];
                return (
                  <article
                    key={feature.id}
                    className="rounded-[18px] sm:rounded-[24px] border border-slate-200/90 bg-white overflow-hidden flex flex-col shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] hover:border-slate-300 transition-colors"
                  >
                    {/* Mascot Showcase Header */}
                    <div
                      className={`${visual.backdropClass} px-3.5 py-3.5 sm:px-6 sm:pt-6 sm:pb-5 flex flex-row items-center gap-3 sm:gap-5 border-b border-slate-100`}
                    >
                      <div className="w-[72px] h-[72px] sm:w-36 sm:h-36 rounded-xl sm:rounded-2xl overflow-hidden shrink-0 shadow-[0_8px_22px_-10px_rgba(15,23,42,0.18)] ring-1 ring-white/90">
                        <img
                          src={visual.mascotSrc}
                          alt={feature.mascotAlt}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover select-none"
                        />
                      </div>
                      <div className="text-left min-w-0">
                        <div
                          className={`text-[0.66rem] sm:text-[0.78rem] font-bold tabular-nums ${visual.accentTextClass}`}
                        >
                          {feature.index}. {t.specialistLabel}
                        </div>
                        <h3 className="mt-0.5 sm:mt-1 text-[0.94rem] sm:text-[1.22rem] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-snug">
                          {feature.title}
                        </h3>
                        <p className="mt-0.5 sm:mt-1.5 text-[0.72rem] sm:text-[0.88rem] text-slate-600 leading-[1.45] sm:leading-[1.65] line-clamp-2 sm:line-clamp-none">
                          {feature.summary}
                        </p>
                      </div>
                    </div>

                    {/* Expanded Concrete Benefits List */}
                    <div className="p-3.5 sm:p-6 flex-1 flex flex-col gap-3 sm:gap-5">
                      <ul className="space-y-1.5 sm:space-y-2.5 flex-1">
                        {feature.benefits.map((benefit) => (
                          <li
                            key={benefit}
                            className="flex items-start gap-2 text-[0.74rem] sm:text-[0.87rem] text-slate-700 leading-[1.45] sm:leading-[1.6]"
                          >
                            <CheckCircle2
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 mt-[2px] sm:mt-[4px] shrink-0 ${visual.accentTextClass}`}
                              aria-hidden="true"
                            />
                            <span>{benefit}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2.5 sm:pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <span className="text-[0.68rem] sm:text-[0.78rem] text-slate-500">
                          {t.freeIncludedLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleFeatureAction(visual.actionType)}
                          className={`text-[0.74rem] sm:text-[0.84rem] font-semibold inline-flex items-center gap-1 sm:gap-1.5 ${visual.accentTextClass} hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap`}
                        >
                          <span>{feature.actionLabel}</span>
                          <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Dashed Divider */}
          <div className="relative border-t border-dashed border-slate-200/90" aria-hidden="true">
            <span className="hidden sm:block absolute -top-1 -left-1 w-2 h-2 bg-white border border-slate-300" />
            <span className="hidden sm:block absolute -top-1 -right-1 w-2 h-2 bg-white border border-slate-300" />
          </div>

          {/* Clean Pricing Overview Section */}
          <section id="pricing" className="px-3 sm:px-10 py-8 sm:py-20">
            <div className="max-w-[620px] mx-auto text-center mb-6 sm:mb-10">
              <h2 className="text-[clamp(1.25rem,3vw,2.2rem)] font-extrabold tracking-[-0.03em] text-[#0F172A] [text-wrap:balance]">
                {t.pricingHeading}
              </h2>
              <p className="mt-1.5 sm:mt-2.5 text-[0.78rem] sm:text-[0.95rem] text-slate-600 leading-[1.55] sm:leading-[1.65]">
                {t.pricingSub}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6 max-w-[920px] mx-auto items-stretch">
              {/* Free Tier */}
              <div className="rounded-[18px] sm:rounded-[24px] border border-slate-200 bg-white p-4 sm:p-7 flex flex-col gap-3.5 sm:gap-5">
                <div>
                  <div className="text-[0.74rem] sm:text-[0.82rem] font-semibold text-slate-500">
                    {t.starterLabel}
                  </div>
                  <div className="mt-0.5 sm:mt-1 flex items-baseline gap-1.5 sm:gap-2">
                    <span className="text-[1.6rem] sm:text-[2.1rem] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">
                      $0
                    </span>
                    <span className="text-[0.76rem] sm:text-[0.88rem] text-slate-500">
                      {t.starterPeriod}
                    </span>
                  </div>
                </div>

                <ul className="space-y-1.5 sm:space-y-2.5 flex-1">
                  {t.starterFeatures.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-[0.74rem] sm:text-[0.87rem] text-slate-700 leading-[1.45] sm:leading-[1.6]"
                    >
                      <CheckCircle2
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-[2px] sm:mt-[4px] shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={onStartChat}
                  className="h-9.5 sm:h-11 w-full rounded-xl border border-slate-200 bg-white text-[#0F172A] text-[0.8rem] sm:text-[0.9rem] font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {t.starterBtn}
                </button>
              </div>

              {/* Pro Tier */}
              <div className="rounded-[18px] sm:rounded-[24px] border border-[#0A6CFF]/35 bg-[#F7FBFF] p-4 sm:p-7 flex flex-col gap-3.5 sm:gap-5">
                <div>
                  <div className="text-[0.74rem] sm:text-[0.82rem] font-semibold text-[#0A6CFF]">
                    {t.proLabel}
                  </div>
                  <div className="mt-0.5 sm:mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className="text-[1.6rem] sm:text-[2.1rem] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">
                      ${PRO_PLANS[0].amountUsd}
                    </span>
                    <span className="text-[0.74rem] sm:text-[0.88rem] text-slate-600">
                      {t.proPriceNote}
                    </span>
                  </div>
                </div>

                <ul className="space-y-1.5 sm:space-y-2.5 flex-1">
                  {t.proBenefits.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-[0.74rem] sm:text-[0.87rem] text-slate-700 leading-[1.45] sm:leading-[1.6]"
                    >
                      <CheckCircle2
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4 mt-[2px] sm:mt-[4px] shrink-0 text-[#0A6CFF]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={onOpenUpgrade ?? onStartChat}
                  className="btn-zyro-blue h-9.5 sm:h-11 w-full rounded-xl text-[0.8rem] sm:text-[0.9rem] inline-flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
                >
                  <span>{t.proBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 py-5 sm:py-8 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-[0.74rem] sm:text-[0.84rem] text-slate-500">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <ZyroLogo size="sm" />
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Globe2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              <span>{t.footerLangLabel}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
            <a href="#preview" className="hover:text-[#0F172A] transition-colors">
              {t.navPreview}
            </a>
            <a href="#features" className="hover:text-[#0F172A] transition-colors">
              {t.navFeatures}
            </a>
            <a href="#pricing" className="hover:text-[#0F172A] transition-colors">
              {t.navPricing}
            </a>
            <LanguageToggleButton lang={lang} onToggle={onChangeLang} />
            <button
              type="button"
              onClick={onStartChat}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              {t.navOpenChat}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
