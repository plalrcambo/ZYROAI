import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';

interface ZyroLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-6 h-6 sm:w-7 sm:h-7 rounded-[7px] sm:rounded-[8px]', text: 'text-[0.95rem] sm:text-[1.08rem]', gap: 'gap-1.5 sm:gap-2' },
  md: { box: 'w-7 h-7 sm:w-8 sm:h-8 rounded-[8px] sm:rounded-[10px]', text: 'text-[1.05rem] sm:text-[1.22rem]', gap: 'gap-2 sm:gap-2.5' },
  lg: { box: 'w-7 h-7 sm:w-10 sm:h-10 rounded-[8px] sm:rounded-[12px]', text: 'text-[1.15rem] sm:text-[1.42rem]', gap: 'gap-1.5 sm:gap-3' },
};

export function ZyroLogo({ size = 'md', className = '' }: ZyroLogoProps) {
  const s = SIZE_MAP[size];
  return (
    <span className={`inline-flex items-center ${s.gap} shrink-0 select-none ${className}`}>
      <span
        className={`${s.box} relative overflow-hidden inline-flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(2,132,199,0.28)]`}
      >
        <img
          src={zyroIcon}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.52]"
        />
      </span>
      <span
        className={`${s.text} font-extrabold tracking-[-0.035em] leading-none font-[Plus_Jakarta_Sans,Inter,sans-serif]`}
      >
        <span className="text-[#0F172A]">ZYRO</span>
        <span className="bg-gradient-to-r from-[#0284C7] via-[#06B6D4] to-[#46A302] bg-clip-text text-transparent">
          AI
        </span>
      </span>
    </span>
  );
}
