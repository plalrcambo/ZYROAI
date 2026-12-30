import { useState } from 'react';
import zyroIcon from '../assets/images/zyroai_site_icon_1798559063728.jpg';

interface ProAvatarProps {
  email: string;
  isPro: boolean;
  isAdmin?: boolean;
  size?: 'sm' | 'md';
  useLogo?: boolean;
  photoURL?: string | null;
}

export function ProAvatar({
  email,
  isPro,
  isAdmin = false,
  size = 'sm',
  useLogo = false,
  photoURL = null,
}: ProAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (email.trim()[0] ?? 'Z').toUpperCase();
  const dim = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const textSize = size === 'sm' ? 'text-[0.82rem]' : 'text-[0.95rem]';
  const safePhoto =
    photoURL && photoURL.startsWith('https://') && !imgFailed ? photoURL : null;

  return (
    <span className="relative inline-flex items-center justify-center shrink-0 select-none">
      <span
        className={`relative rounded-full p-[2.5px] ${
          isPro ? 'zyro-pro-ring shadow-[0_4px_14px_rgba(2,132,199,0.34)]' : 'bg-[#E5E7EB]'
        }`}
      >
        <span
          className={`${dim} rounded-full overflow-hidden bg-white flex items-center justify-center font-extrabold ${textSize} text-[#0F172A] ring-2 ring-white`}
        >
          {safePhoto ? (
            <img
              src={safePhoto}
              alt="Google account avatar"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : useLogo ? (
            <img
              src={zyroIcon}
              alt="ZYROAI account"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.52]"
            />
          ) : (
            <span aria-hidden="true">{initial}</span>
          )}
        </span>
      </span>

      {isPro && (
        <span
          aria-label={isAdmin ? 'Pro admin active' : 'Pro subscription active'}
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#46A302] text-white text-[0.55rem] font-extrabold tracking-[0.06em] leading-none ring-2 ring-white shadow-sm whitespace-nowrap"
        >
          PRO
        </span>
      )}
    </span>
  );
}
