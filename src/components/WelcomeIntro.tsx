import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';
import { ZyroLogo } from './ZyroLogo';
import {
  ArrowRight,
  Code2,
  Globe2,
  PenLine,
  Sparkles,
  TableProperties,
  BookOpenCheck,
} from 'lucide-react';

interface WelcomeIntroProps {
  userEmail?: string | null;
  onStartChat: () => void;
  onStartCode: () => void;
  onOpenAuth?: () => void;
  onOpenUpgrade?: () => void;
}

const BENEFITS = [
  {
    icon: Code2,
    title: 'Code Mode',
    desc: 'Write, debug, refactor, and explain code in Python, JS/TS, SQL, C++, and more with test cases.',
    accentBg: 'bg-[#EEFBE3]',
    accentText: 'text-[#3B8700]',
  },
  {
    icon: PenLine,
    title: 'Writing Studio',
    desc: 'Polish grammar, rewrite tone, draft professional emails, reports, essays, and speeches cleanly.',
    accentBg: 'bg-[#F3EEFF]',
    accentText: 'text-[#7C3AED]',
  },
  {
    icon: BookOpenCheck,
    title: 'Quiz & Flashcards',
    desc: 'Upload notes, images, or PDFs and practice instantly with interactive quizzes and flip flashcards.',
    accentBg: 'bg-[#FFF3E6]',
    accentText: 'text-[#D97706]',
  },
  {
    icon: TableProperties,
    title: 'Translate & Data',
    desc: 'Translate any language with IPA & Khmer reading guides, or analyze CSV tables & Excel formulas.',
    accentBg: 'bg-[#E9F6FF]',
    accentText: 'text-[#0284C7]',
  },
];

export function WelcomeIntro({
  userEmail = null,
  onStartChat,
  onStartCode,
  onOpenAuth,
  onOpenUpgrade,
}: WelcomeIntroProps) {
  return (
    <div className="min-h-[100dvh] w-full bg-pastel-ambient flex flex-col text-[#111827]">
      {/* Clean Top Bar */}
      <header className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 h-[74px] flex items-center justify-between gap-3">
        <div className="flex items-center min-w-0">
          <ZyroLogo size="lg" />
        </div>

        <nav className="glass-pill-bar flex items-center gap-1" aria-label="Quick navigation">
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[0.84rem] font-semibold text-[#1F2937] hover:text-[#0369A1] hover:bg-white/60 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Pricing</span>
            </button>
          )}
          {userEmail ? (
            <span className="hidden sm:inline-flex items-center h-9 px-3 text-[0.8rem] font-semibold text-[#0369A1] truncate max-w-[150px]">
              {userEmail.split('@')[0]}
            </span>
          ) : (
            onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[0.84rem] font-semibold text-[#1F2937] hover:text-[#216100] hover:bg-white/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Sign In</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={onStartChat}
            className="btn-liquid-glass-active h-9 px-5 text-[0.86rem] rounded-full inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Open Chat</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      </header>

      {/* Main Intro Content */}
      <main className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-center gap-8 sm:gap-10">
        {/* Hero Card */}
        <section className="card-3d p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-[1.25fr_0.85fr] gap-6 sm:gap-8 items-center">
          <div className="space-y-5 text-center lg:text-left">
            <h1 className="text-[clamp(2rem,4.3vw,3.35rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#0F172A] [text-wrap:balance]">
              Meet <span className="gradient-text-orange-red">ZYROAI</span> — fast, clear, and multilingual.
            </h1>

            <p className="text-[1rem] sm:text-[1.08rem] leading-[1.68] text-[#4B5563] max-w-xl mx-auto lg:mx-0">
              Code smarter, polish writing, practice with interactive quizzes, translate with phonetics, analyze data, speak by voice, or generate free visuals — in any language.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={onStartChat}
                className="btn-hd-primary h-12 px-7 text-[0.96rem] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Start Chatting</span>
              </button>

              <button
                type="button"
                onClick={onStartCode}
                className="btn-liquid-glass h-12 px-6 text-[0.95rem] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                <span>Open Code Mode</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="relative w-full max-w-[340px] sm:max-w-[360px] aspect-[4/3] rounded-[32px] bg-gradient-to-br from-[#F0F9FF] via-white to-[#F2FCE8] border border-[#CFE9F8] p-7 sm:p-9 flex flex-col items-center justify-center gap-4 shadow-[0_18px_40px_rgba(2,132,199,0.14),0_2px_0_rgba(255,255,255,0.95)_inset]">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[28px] overflow-hidden shadow-[0_16px_36px_rgba(2,132,199,0.34)] ring-2 ring-white/90">
                <img
                  src={zyroIcon}
                  alt="ZYROAI"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.52] select-none"
                />
              </div>
              <span className="text-[1.6rem] font-extrabold tracking-[-0.035em] leading-none font-[Plus_Jakarta_Sans,Inter,sans-serif]">
                <span className="text-[#0F172A]">ZYRO</span>
                <span className="bg-gradient-to-r from-[#0284C7] via-[#06B6D4] to-[#46A302] bg-clip-text text-transparent">
                  AI
                </span>
              </span>
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section aria-label="Key capabilities" className="space-y-4">
          <div className="flex items-center justify-center gap-2 text-center">
            <Globe2 className="w-5 h-5 text-[#46A302]" aria-hidden="true" />
            <h2 className="text-[1.25rem] sm:text-[1.4rem] font-extrabold tracking-[-0.02em] text-[#0F172A]">
              All specialist skills in one workspace
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="card-3d p-5 flex flex-col gap-3"
                >
                  <div
                    className={`w-11 h-11 rounded-2xl ${item.accentBg} ${item.accentText} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.3]" aria-hidden="true" />
                  </div>
                  <h3 className="text-[0.98rem] font-bold text-[#0F172A] leading-[1.35]">
                    {item.title}
                  </h3>
                  <p className="text-[0.87rem] text-[#4B5563] leading-[1.6]">
                    {item.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
