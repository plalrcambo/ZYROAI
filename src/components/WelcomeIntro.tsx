import {
  ArrowRight,
  Globe2,
  LayoutTemplate,
  Mic,
  Sparkles,
  Zap,
} from 'lucide-react';
import mascotHero from '../assets/images/mascot_hero_1798362506836.jpg';
import mascotAvatar from '../assets/images/mascot_avatar_1798362508378.jpg';

interface WelcomeIntroProps {
  onStartChat: () => void;
  onStartCanvas: () => void;
}

const BENEFITS = [
  {
    icon: Zap,
    title: 'Auto · Daily · Pro',
    desc: 'One smart selector adapts to every prompt — quick everyday answers or deep Pro reasoning.',
    accentBg: 'bg-[#EEFBE3]',
    accentText: 'text-[#3B8700]',
  },
  {
    icon: Globe2,
    title: 'Any Language, Live Research',
    desc: 'Ask in English, Khmer, Japanese, French, or any language — ZYROAI responds fluently with verified sources.',
    accentBg: 'bg-[#E9F6FF]',
    accentText: 'text-[#0284C7]',
  },
  {
    icon: Mic,
    title: 'Voice Input & Free AI Art',
    desc: 'Speak naturally, paste screenshots with Ctrl+V, and generate custom artwork completely free.',
    accentBg: 'bg-[#FFF3E6]',
    accentText: 'text-[#D97706]',
  },
  {
    icon: LayoutTemplate,
    title: 'Live Canvas Studio',
    desc: 'Design modern interactive websites and preview them live side-by-side in desktop or mobile view.',
    accentBg: 'bg-[#F3EEFF]',
    accentText: 'text-[#7C3AED]',
  },
];

export function WelcomeIntro({ onStartChat, onStartCanvas }: WelcomeIntroProps) {
  return (
    <div className="min-h-[100dvh] w-full bg-pastel-ambient flex flex-col text-[#111827]">
      {/* Clean Top Bar */}
      <header className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 h-[74px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={mascotAvatar}
            alt="ZYROAI"
            className="w-10 h-10 rounded-full object-cover border-2 border-[#D9F2C2] shrink-0 shadow-sm"
          />
          <span className="text-[1.28rem] font-extrabold tracking-tight gradient-text-orange-red whitespace-nowrap">
            ZYROAI
          </span>
        </div>

        <nav className="glass-pill-bar flex items-center gap-1" aria-label="Quick navigation">
          <button
            type="button"
            onClick={onStartCanvas}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-[0.84rem] font-semibold text-[#1F2937] hover:text-[#216100] hover:bg-white/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Canvas</span>
          </button>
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
              Study, research, write code, generate free visuals, speak by voice, or build live websites — in any language you speak.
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
                onClick={onStartCanvas}
                className="btn-liquid-glass h-12 px-6 text-[0.95rem] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <LayoutTemplate className="w-4 h-4" aria-hidden="true" />
                <span>Open Canvas Studio</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="relative w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] rounded-[32px] bg-[#F4FDE9] border-2 border-[#D9F2C2] p-3 flex items-center justify-center shadow-[0_6px_0_#CBE9AC]">
              <img
                src={mascotHero}
                alt="ZYROAI mascot"
                className="w-full h-full object-contain rounded-[24px] mix-blend-multiply"
              />
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section aria-label="Key capabilities" className="space-y-4">
          <h2 className="text-[1.25rem] sm:text-[1.4rem] font-extrabold tracking-[-0.02em] text-[#0F172A] text-center">
            Everything you need in one workspace
          </h2>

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
