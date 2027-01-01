import { useState } from 'react';
import mascotCodeBuilder from '../assets/images/mascot_code_builder_1798779543633.jpg';
import mascotImageStudio from '../assets/images/mascot_image_studio_1798779544022.jpg';
import mascotWritingStudio from '../assets/images/mascot_writing_studio_1798779543476.jpg';
import mascotQuizTutor from '../assets/images/mascot_quiz_tutor_1798779544709.jpg';
import mascotTranslateData from '../assets/images/mascot_translate_data_1798779545042.jpg';
import mascotSecurityShield from '../assets/images/mascot_security_shield_1798779545107.jpg';
import { ZyroLogo } from './ZyroLogo';
import { PRO_PLANS, PRO_BENEFITS_EN } from '../utils/plans';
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
  userEmail?: string | null;
  onStartChat: () => void;
  onStartCode: () => void;
  onOpenAuth?: () => void;
  onOpenUpgrade?: () => void;
}

type PreviewTabId = 'overview' | 'code' | 'images' | 'writing' | 'quiz' | 'security';

interface FeatureShowcaseItem {
  id: string;
  index: string;
  title: string;
  summary: string;
  mascotSrc: string;
  mascotAlt: string;
  backdropClass: string;
  accentTextClass: string;
  benefits: string[];
  actionLabel: string;
  actionType: 'chat' | 'code';
}

const FEATURE_SHOWCASE: readonly FeatureShowcaseItem[] = [
  {
    id: 'code-web',
    index: '01',
    title: 'Code & Live Website Builder',
    summary:
      'Generate production-ready single-file websites, apps, and algorithms with an instant sandboxed preview window.',
    mascotSrc: mascotCodeBuilder,
    mascotAlt: 'Cute robot mascot wearing glasses working on a laptop beside UI browser cards',
    backdropClass: 'bg-[#F2FBF6]',
    accentTextClass: 'text-[#057A55]',
    actionLabel: 'Open Code Mode',
    actionType: 'code',
    benefits: [
      'Generates complete HTML, CSS, and interactive JavaScript pages ready to open in any browser.',
      'Instant Live Preview toggle with Desktop and Mobile frame switching and fullscreen view.',
      'Download generated sites as standalone index.html or scalable SVG files in one click.',
      'Two-pass code accuracy check catches syntax bugs, broken imports, and edge cases early.',
      'Supports Python, TypeScript, React, SQL, C++, Java, PHP, and shell scripting with clear explanations.',
      'Refactors messy legacy functions into clean, modular, documented code with test cases.',
    ],
  },
  {
    id: 'image-studio',
    index: '02',
    title: 'AI Image & Brand Logo Studio',
    summary:
      'Create custom artwork, product visuals, posters, and clean vector-style logos straight inside your conversation.',
    mascotSrc: mascotImageStudio,
    mascotAlt: 'Cute white cat artist mascot holding a wooden paintbrush beside a framed mountain painting',
    backdropClass: 'bg-[#F0F8FF]',
    accentTextClass: 'text-[#0369A1]',
    actionLabel: 'Start Creating',
    actionType: 'chat',
    benefits: [
      'Smart art-director prompt expansion turns short ideas into detailed studio-grade descriptions.',
      'Automatic aspect ratio selection for 1:1 logos, 3:4 posters, 4:3 cards, and 16:9 banners.',
      'High-definition generation with multi-engine fallback so visual requests always deliver a crisp result.',
      'One-click Save to download finished images directly to your phone or desktop.',
      'Built-in Retry button to regenerate fresh artistic variations without retyping your prompt.',
      'Clean layered vector SVG fallback for brand marks, icons, and crisp geometric emblems.',
    ],
  },
  {
    id: 'writing-studio',
    index: '03',
    title: 'Writing & Document Studio',
    summary:
      'Turn rough notes, emails, essays, and PDF documents into clear, persuasive prose in any tone or language.',
    mascotSrc: mascotWritingStudio,
    mascotAlt: 'Cute lavender owl mascot holding a fountain pen beside stacked notebooks',
    backdropClass: 'bg-[#F6F3FF]',
    accentTextClass: 'text-[#6D28D9]',
    actionLabel: 'Draft with AI',
    actionType: 'chat',
    benefits: [
      'Fixes grammar, spelling, clarity, and sentence rhythm without losing your personal voice.',
      'Switches smoothly between formal business, academic, friendly, and executive tones.',
      'Drafts proposals, client emails, cover letters, reports, speeches, and social announcements.',
      'Summarizes long uploaded PDFs, articles, and meeting notes into structured key takeaways.',
      'Formats complex explanations with clean headings, comparison tables, and step-by-step outlines.',
      'Writes fluent Khmer and English side by side with natural phrasing and crisp readability.',
    ],
  },
  {
    id: 'quiz-tutor',
    index: '04',
    title: 'Quiz, Flashcards & Study Coach',
    summary:
      'Master exams faster by turning photos, textbooks, and notes into interactive practice quizzes and flip cards.',
    mascotSrc: mascotQuizTutor,
    mascotAlt: 'Cute bear mascot wearing a graduation cap holding flashcards and a glowing lightbulb',
    backdropClass: 'bg-[#FFF9EE]',
    accentTextClass: 'text-[#B45309]',
    actionLabel: 'Practice Now',
    actionType: 'chat',
    benefits: [
      'Generates interactive multiple-choice quizzes with instant feedback and answer explanations.',
      'Builds flippable study flashcards for vocabulary, definitions, formulas, and exam revision.',
      'Solves math, physics, and chemistry problems step by step with properly typeset equations.',
      'Upload a photo of a worksheet or notebook page to receive guided hints and worked solutions.',
      'Adapts explanation difficulty from beginner intuition up to university-level proofs.',
      'Tracks your study flow inside each conversation so follow-up questions keep full context.',
    ],
  },
  {
    id: 'translate-data',
    index: '05',
    title: 'Translate, Voice & Data Analyst',
    summary:
      'Bridge languages naturally with pronunciation guides, speak hands-free, and turn raw CSV tables into answers.',
    mascotSrc: mascotTranslateData,
    mascotAlt: 'Cute penguin mascot holding a mini world globe beside a pastel bar chart tablet',
    backdropClass: 'bg-[#EFFAFC]',
    accentTextClass: 'text-[#0E7490]',
    actionLabel: 'Explore Mode',
    actionType: 'chat',
    benefits: [
      'Translates across Khmer, English, Chinese, Japanese, Korean, Thai, French, and more.',
      'Includes IPA pronunciation guides and Khmer phonetic reading hints for faster speaking practice.',
      'Built-in voice microphone input lets you dictate questions naturally without typing.',
      'Analyzes uploaded CSV and spreadsheet tables to spot trends, totals, anomalies, and summaries.',
      'Writes clean Excel, Google Sheets, and SQL formulas tailored to your exact column structure.',
      'Explains idioms, polite registers, and cultural context instead of stiff word-for-word translation.',
    ],
  },
  {
    id: 'security-shield',
    index: '06',
    title: 'Security Shield & Website Audit',
    summary:
      'Inspect snippets, APIs, and full websites for vulnerabilities with prioritized fixes and hardened replacement code.',
    mascotSrc: mascotSecurityShield,
    mascotAlt: 'Cute mint guardian puppy mascot holding an emerald shield with a white checkmark',
    backdropClass: 'bg-[#F0FBF4]',
    accentTextClass: 'text-[#047857]',
    actionLabel: 'Run Security Check',
    actionType: 'chat',
    benefits: [
      'Flags SQL injection, XSS, CSRF, broken authentication, and insecure API route patterns.',
      'Detects accidentally pasted secrets, weak token handling, and missing input validation.',
      'Ranks findings clearly from Critical to Low so you know exactly which risk to fix first.',
      'Delivers copy-ready hardened replacement code alongside every vulnerability explanation.',
      'Reviews CORS policies, HTTP security headers, rate limits, and Firestore access rules.',
      'Protects account privacy with salted password hashing, session verification, and Pro access gates.',
    ],
  },
];

const PREVIEW_TABS: readonly {
  id: PreviewTabId;
  label: string;
  count?: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'code', label: 'Code & Web', count: 'HTML', icon: Code2 },
  { id: 'images', label: 'Image Studio', count: '4 sizes', icon: ImageIcon },
  { id: 'writing', label: 'Writing', icon: PenLine },
  { id: 'quiz', label: 'Quiz Cards', count: 'Interactive', icon: BookOpenCheck },
  { id: 'security', label: 'Security', count: 'Audit', icon: ShieldCheck },
];

const FREE_PLAN_FEATURES: readonly string[] = [
  'Unlimited access to Auto, Code, Writing, Quiz, Translate & Data, and Security modes',
  'Free AI image generation, brand logo drafts, and retry variations',
  'Live HTML/CSS/JS website preview with Desktop and Mobile switcher',
  'Voice dictation and file or photo uploads inside chat',
  'Persistent account history synced across sessions',
];

const QUIZ_DEMO_CARDS = [
  {
    q: 'Which HTTP header helps prevent clickjacking inside third-party iframes?',
    a: 'Content-Security-Policy (frame-ancestors) or X-Frame-Options: DENY / SAMEORIGIN.',
  },
  {
    q: 'Why should SQL queries always use parameterized placeholders?',
    a: 'They keep user input separate from SQL syntax so attackers cannot inject arbitrary commands.',
  },
];

export function WelcomeIntro({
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
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4 sm:gap-8">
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
              Preview
            </a>
            <a
              href="#features"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#pricing"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            {userEmail ? (
              <span className="text-slate-500 whitespace-nowrap shrink-0 max-w-[140px] truncate">
                {userEmail.split('@')[0]}
              </span>
            ) : (
              onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              )
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {!userEmail && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="md:hidden text-[0.86rem] font-semibold text-slate-700 hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer px-2 py-2"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={onStartChat}
              className="btn-zyro-blue h-10 px-5 rounded-full text-[0.88rem] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Chat</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">
        {/* Framed Editorial Center Column with Dashed Vertical Architectural Guides */}
        <div className="relative max-w-[1160px] mx-auto border-x border-dashed border-slate-200/90">
          {/* Hero Section */}
          <section className="px-5 sm:px-10 pt-14 pb-12 sm:pt-20 sm:pb-16 text-center">
            <h1 className="mx-auto max-w-[820px] text-[clamp(2.25rem,5.2vw,3.85rem)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#0F172A] [text-wrap:balance]">
              One smart AI workspace for{' '}
              <span className="bg-gradient-to-r from-[#0A6CFF] via-[#0284C7] to-[#059669] bg-clip-text text-transparent">
                coding, visuals, and study
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-[600px] text-[1rem] sm:text-[1.1rem] leading-[1.68] text-slate-600">
              Build live websites, create images and brand logos, polish writing, study with
              interactive quizzes, translate with phonetics, and audit code security — in English,
              Khmer, and any language.
            </p>

            {/* Dual Centered Action Buttons matching reference rhythm */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={onStartChat}
                className="btn-zyro-blue h-12 px-7 rounded-xl text-[0.95rem] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Start Chatting</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartCode}
                className="h-12 px-6 rounded-xl bg-white border border-slate-200 text-[#0F172A] text-[0.94rem] font-semibold inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-[#0A6CFF]" aria-hidden="true" />
                <span>Try Code &amp; Web Builder</span>
              </button>
            </div>

            {/* Quiet Unboxed Metadata Line */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[0.8rem] text-slate-500">
              <span>Free tier included</span>
              <span aria-hidden="true">·</span>
              <span>Works in English, Khmer &amp; multilingual</span>
              <span aria-hidden="true">·</span>
              <span>Instant ABA KHQR Pro upgrade</span>
            </div>
          </section>

          {/* Architectural Dashed Seam with Tiny Corner Anchor Squares */}
          <div className="relative border-t border-dashed border-slate-200/90" aria-hidden="true">
            <span className="hidden sm:block absolute -top-1 -left-1 w-2 h-2 bg-white border border-slate-300" />
            <span className="hidden sm:block absolute -top-1 -right-1 w-2 h-2 bg-white border border-slate-300" />
          </div>

          {/* Interactive Framed Workspace Preview (inspired directly by Screenshot 1) */}
          <section
            id="preview"
            aria-label="Interactive workspace preview"
            className="relative px-4 sm:px-10 py-10 sm:py-14"
          >
            {/* Subtle Desktop Margin Annotation */}
            <div
              className="hidden xl:flex flex-col items-start gap-1 absolute -right-[138px] top-16 text-slate-500 pointer-events-none select-none"
              aria-hidden="true"
            >
              <span className="text-[0.82rem] font-medium leading-tight italic w-[124px]">
                Click any mode to preview live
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

            <div className="rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_64px_-22px_rgba(15,23,42,0.12)] overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-[232px_1fr] min-h-[430px]">
                {/* Miniature Workspace Sidebar */}
                <aside className="bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-slate-200/80 p-3.5 sm:p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#0A6CFF] text-white text-[0.76rem] font-extrabold flex items-center justify-center shrink-0">
                        Z
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[0.84rem] font-bold text-[#0F172A] truncate">
                          ZYROAI Studio
                        </div>
                        <div className="text-[0.7rem] text-slate-500">Workspace Preview</div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Mode Tabs */}
                  <div
                    className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0"
                    role="tablist"
                    aria-label="Workspace modes"
                  >
                    {PREVIEW_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = previewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setPreviewTab(tab.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[0.82rem] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)] border border-slate-200/90'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A] border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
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
                    <span className="font-semibold text-slate-700">Ready in chat</span>
                    <span>Switch modes anytime in the composer bar without losing context.</span>
                  </div>
                </aside>

                {/* Preview Canvas */}
                <div className="p-5 sm:p-7 flex flex-col gap-5 bg-white">
                  {/* Top Bar Inside Mockup */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="text-[0.86rem] text-slate-500">
                      <span>ZYROAI</span>
                      <span className="mx-2 text-slate-300">/</span>
                      <span className="font-semibold text-[#0F172A]">
                        {PREVIEW_TABS.find((t) => t.id === previewTab)?.label}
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
                            <span>Desktop</span>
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
                            <span>Mobile</span>
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={previewTab === 'code' ? onStartCode : onStartChat}
                        className="text-[0.8rem] font-semibold text-[#0A6CFF] hover:text-[#0052D6] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <span>Open live</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Tab Content */}
                  {previewTab === 'overview' && (
                    <div className="flex flex-col gap-6 flex-1">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                        {[
                          { label: 'Specialist Modes', value: '6', note: 'Auto to Security' },
                          { label: 'Web Preview', value: 'Live', note: 'Desktop & Mobile' },
                          { label: 'Image Ratios', value: '4', note: '1:1, 3:4, 4:3, 16:9' },
                          { label: 'Audit Passes', value: '2x', note: 'Syntax & Security' },
                        ].map((stat) => (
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
                              Built-in workspace capabilities
                            </span>
                            <span className="text-[0.74rem] text-slate-500">All included</span>
                          </div>
                          <div className="space-y-2.5 text-[0.82rem] text-slate-600">
                            {[
                              { name: 'Code & Live Website Preview', pct: 'w-full', color: 'bg-[#0A6CFF]' },
                              { name: 'Image & Brand Logo Generation', pct: 'w-[92%]', color: 'bg-[#0EA5E9]' },
                              { name: 'Khmer & Multilingual Writing', pct: 'w-[96%]', color: 'bg-[#10B981]' },
                              { name: 'Quizzes, Flashcards & Math', pct: 'w-[88%]', color: 'bg-[#F59E0B]' },
                              { name: 'Security & Vulnerability Audit', pct: 'w-[90%]', color: 'bg-[#059669]' },
                            ].map((row) => (
                              <div key={row.name} className="space-y-1">
                                <div className="flex items-center justify-between gap-2 text-[0.78rem]">
                                  <span className="font-medium text-slate-700">{row.name}</span>
                                  <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                                </div>
                                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <div className={`h-full rounded-full ${row.color} ${row.pct}`} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4">
                          <div>
                            <div className="text-[0.86rem] font-bold text-[#0F172A]">
                              Start with any specialist
                            </div>
                            <p className="mt-1 text-[0.8rem] text-slate-600 leading-relaxed">
                              Pick a mode below to jump right into a live sample inside this frame.
                            </p>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'code' as const, src: mascotCodeBuilder, label: 'Code', bg: 'bg-[#F2FBF6]' },
                              { id: 'images' as const, src: mascotImageStudio, label: 'Art', bg: 'bg-[#F0F8FF]' },
                              { id: 'security' as const, src: mascotSecurityShield, label: 'Shield', bg: 'bg-[#F0FBF4]' },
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
                                <span className="text-[0.72rem] font-semibold text-slate-700">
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
  <h1>Cafe Angkor</h1>
  <p>Fresh roasted daily in Phnom Penh.</p>
  <button>View Menu</button>
</section>`}</pre>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center">
                        <div
                          className={`rounded-xl bg-white border border-slate-200 shadow-sm p-5 transition-all duration-200 ${
                            previewViewport === 'mobile' ? 'w-[220px] text-center' : 'w-full'
                          }`}
                        >
                          <div className="text-[0.72rem] font-semibold text-[#059669]">
                            Live preview
                          </div>
                          <h4 className="mt-1.5 text-[1.15rem] font-extrabold text-[#0F172A]">
                            Cafe Angkor
                          </h4>
                          <p className="mt-1 text-[0.8rem] text-slate-600">
                            Fresh roasted daily in Phnom Penh.
                          </p>
                          <button
                            type="button"
                            onClick={onStartCode}
                            className="mt-4 h-8 px-4 rounded-lg bg-[#0A6CFF] text-white text-[0.76rem] font-semibold cursor-pointer hover:bg-[#0058E6] transition-colors"
                          >
                            View Menu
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
                          alt="Generated cat artist mascot"
                          referrerPolicy="no-referrer"
                          className="w-40 h-40 object-cover rounded-xl"
                        />
                      </div>
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center gap-2 text-[0.82rem] font-semibold text-[#0369A1]">
                            <Wand2 className="w-4 h-4" aria-hidden="true" />
                            <span>Smart art direction &amp; aspect ratios</span>
                          </div>
                          <h4 className="mt-1 text-[1.1rem] font-bold text-[#0F172A]">
                            Describe what you want once — download clean high-resolution art.
                          </h4>
                          <p className="mt-1.5 text-[0.85rem] text-slate-600 leading-relaxed">
                            Choose square icons, tall posters, product cards, or widescreen banners
                            automatically. Tap Retry to explore another style or Save to keep it.
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[0.76rem]">
                          {[
                            { ratio: '1:1', use: 'Logo & Icon' },
                            { ratio: '3:4', use: 'Poster' },
                            { ratio: '4:3', use: 'Feature Card' },
                            { ratio: '16:9', use: 'Banner' },
                          ].map((r) => (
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
                          Original draft
                        </div>
                        <p className="text-[0.86rem] text-slate-600 leading-relaxed">
                          &ldquo;hi team i want ask if we can move meeting to friday because im not
                          finish the website design yet thanks&rdquo;
                        </p>
                      </div>
                      <div className="rounded-xl border border-violet-200 bg-[#FAF8FF] p-4 space-y-2">
                        <div className="text-[0.74rem] font-semibold text-[#6D28D9]">
                          Polished professional version
                        </div>
                        <p className="text-[0.86rem] text-[#0F172A] leading-relaxed">
                          &ldquo;Hi team, could we move our meeting to Friday? I&rsquo;m finalizing
                          the website design and want to share a complete update. Thank you!&rdquo;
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
                          {demoCardFlipped ? 'Answer — click to flip back' : 'Question — click to flip'}
                        </span>
                        <p className="text-[0.98rem] font-semibold text-[#0F172A] leading-relaxed">
                          {demoCardFlipped
                            ? QUIZ_DEMO_CARDS[demoCardIdx].a
                            : QUIZ_DEMO_CARDS[demoCardIdx].q}
                        </p>
                      </button>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDemoCardIdx((idx) => (idx + 1) % QUIZ_DEMO_CARDS.length);
                            setDemoCardFlipped(false);
                          }}
                          className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-[0.8rem] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Next sample card</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {previewTab === 'security' && (
                    <div className="space-y-2.5 flex-1">
                      {[
                        {
                          title: 'Parameterized SQL queries enforced',
                          detail: 'Prevents SQL injection across login, billing, and search routes.',
                          level: 'Protected',
                          cls: 'text-[#047857]',
                        },
                        {
                          title: 'Sandboxed HTML preview iframe',
                          detail: 'Generated web apps run safely without access to session storage.',
                          level: 'Protected',
                          cls: 'text-[#047857]',
                        },
                        {
                          title: 'Webhook HMAC signature verification',
                          detail: 'Payments are verified before activating any Pro subscription.',
                          level: 'Verified',
                          cls: 'text-[#0369A1]',
                        },
                        {
                          title: 'Server-side Pro access gate',
                          detail: 'High-depth Pro reasoning requires an active verified plan.',
                          level: 'Enforced',
                          cls: 'text-[#047857]',
                        },
                      ].map((row) => (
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
                          <span className={`text-[0.76rem] font-semibold whitespace-nowrap shrink-0 ${row.cls}`}>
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
          <section id="features" className="px-5 sm:px-10 py-14 sm:py-20">
            <div className="max-w-[680px] mx-auto text-center mb-12 sm:mb-14">
              <div className="inline-flex items-center gap-2 text-[0.82rem] font-semibold text-[#0A6CFF]">
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>Specialist assistants</span>
              </div>
              <h2 className="mt-2.5 text-[clamp(1.7rem,3.4vw,2.45rem)] font-extrabold tracking-[-0.03em] leading-[1.15] text-[#0F172A] [text-wrap:balance]">
                Six friendly helpers built for real everyday work
              </h2>
              <p className="mt-3 text-[0.98rem] text-slate-600 leading-[1.65]">
                Each mode pairs a dedicated character with tailored prompts, tools, and output
                formats so you get accurate results faster.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-7">
              {FEATURE_SHOWCASE.map((feature) => (
                <article
                  key={feature.id}
                  className="rounded-[24px] border border-slate-200/90 bg-white overflow-hidden flex flex-col shadow-[0_8px_28px_-18px_rgba(15,23,42,0.12)] hover:border-slate-300 transition-colors"
                >
                  {/* Mascot Showcase Header */}
                  <div
                    className={`${feature.backdropClass} px-6 pt-6 pb-5 flex flex-col sm:flex-row items-center gap-5 border-b border-slate-100`}
                  >
                    <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden shrink-0 shadow-[0_8px_22px_-10px_rgba(15,23,42,0.18)] ring-1 ring-white/90">
                      <img
                        src={feature.mascotSrc}
                        alt={feature.mascotAlt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover select-none"
                      />
                    </div>
                    <div className="text-center sm:text-left min-w-0">
                      <div className={`text-[0.78rem] font-bold tabular-nums ${feature.accentTextClass}`}>
                        {feature.index}. Specialist mode
                      </div>
                      <h3 className="mt-1 text-[1.24rem] font-extrabold tracking-[-0.02em] text-[#0F172A] leading-snug">
                        {feature.title}
                      </h3>
                      <p className="mt-1.5 text-[0.88rem] text-slate-600 leading-[1.6]">
                        {feature.summary}
                      </p>
                    </div>
                  </div>

                  {/* Expanded Concrete Benefits List */}
                  <div className="p-6 flex-1 flex flex-col gap-5">
                    <ul className="space-y-2.5 flex-1">
                      {feature.benefits.map((benefit) => (
                        <li
                          key={benefit}
                          className="flex items-start gap-2.5 text-[0.87rem] text-slate-700 leading-[1.55]"
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-[3px] shrink-0 ${feature.accentTextClass}`}
                            aria-hidden="true"
                          />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[0.78rem] text-slate-500">Included on Free tier</span>
                      <button
                        type="button"
                        onClick={() => handleFeatureAction(feature.actionType)}
                        className={`text-[0.84rem] font-semibold inline-flex items-center gap-1.5 ${feature.accentTextClass} hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap`}
                      >
                        <span>{feature.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Dashed Divider */}
          <div className="relative border-t border-dashed border-slate-200/90" aria-hidden="true">
            <span className="hidden sm:block absolute -top-1 -left-1 w-2 h-2 bg-white border border-slate-300" />
            <span className="hidden sm:block absolute -top-1 -right-1 w-2 h-2 bg-white border border-slate-300" />
          </div>

          {/* Clean Pricing Overview Section */}
          <section id="pricing" className="px-5 sm:px-10 py-14 sm:py-20">
            <div className="max-w-[620px] mx-auto text-center mb-10">
              <h2 className="text-[clamp(1.65rem,3vw,2.2rem)] font-extrabold tracking-[-0.03em] text-[#0F172A] [text-wrap:balance]">
                Simple plans, pay with ABA KHQR
              </h2>
              <p className="mt-2.5 text-[0.95rem] text-slate-600">
                Start free with all six specialist modes. Upgrade anytime for deeper reasoning and
                priority checks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-[920px] mx-auto items-stretch">
              {/* Free Tier */}
              <div className="rounded-[24px] border border-slate-200 bg-white p-7 flex flex-col gap-5">
                <div>
                  <div className="text-[0.82rem] font-semibold text-slate-500">Starter</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-[2.1rem] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">
                      $0
                    </span>
                    <span className="text-[0.88rem] text-slate-500">forever</span>
                  </div>
                </div>

                <ul className="space-y-2.5 flex-1">
                  {FREE_PLAN_FEATURES.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[0.87rem] text-slate-700 leading-[1.55]"
                    >
                      <CheckCircle2 className="w-4 h-4 mt-[3px] shrink-0 text-slate-400" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={onStartChat}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white text-[#0F172A] text-[0.9rem] font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Start Free
                </button>
              </div>

              {/* Pro Tier */}
              <div className="rounded-[24px] border border-[#0A6CFF]/35 bg-[#F7FBFF] p-7 flex flex-col gap-5">
                <div>
                  <div className="text-[0.82rem] font-semibold text-[#0A6CFF]">ZYROAI Pro</div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-[2.1rem] font-extrabold tracking-[-0.03em] text-[#0F172A] tabular-nums">
                      ${PRO_PLANS[0].amountUsd}
                    </span>
                    <span className="text-[0.88rem] text-slate-600">
                      / month · or ${PRO_PLANS[1].amountUsd} for 6 mo · ${PRO_PLANS[2].amountUsd} / year
                    </span>
                  </div>
                </div>

                <ul className="space-y-2.5 flex-1">
                  {PRO_BENEFITS_EN.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[0.87rem] text-slate-700 leading-[1.55]"
                    >
                      <CheckCircle2 className="w-4 h-4 mt-[3px] shrink-0 text-[#0A6CFF]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={onOpenUpgrade ?? onStartChat}
                  className="btn-zyro-blue h-11 w-full rounded-xl text-[0.9rem] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Upgrade with ABA KHQR</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[0.84rem] text-slate-500">
          <div className="flex items-center gap-3">
            <ZyroLogo size="sm" />
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>English &amp; Khmer</span>
            </span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#preview" className="hover:text-[#0F172A] transition-colors">
              Preview
            </a>
            <a href="#features" className="hover:text-[#0F172A] transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-[#0F172A] transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={onStartChat}
              className="hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              Open Chat
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
