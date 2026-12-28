import { useId } from 'react';

interface HdRingSpinnerProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Crisp HD steady-spinning gradient ring loader with zero stuttering or bouncing dots.
 */
export function HdRingSpinner({
  size = 24,
  strokeWidth = 3.5,
  className = '',
}: HdRingSpinnerProps) {
  const gradId = useId();
  const radius = 14;
  const circumference = 2 * Math.PI * radius;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className={`hd-spinner-svg shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9DF52A" />
          <stop offset="55%" stopColor="#58CC02" />
          <stop offset="100%" stopColor="#2E8B00" />
        </linearGradient>
      </defs>
      <circle
        cx="18"
        cy="18"
        r={radius}
        fill="none"
        stroke="#E2F5CE"
        strokeWidth={strokeWidth}
      />
      <circle
        cx="18"
        cy="18"
        r={radius}
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={`${(circumference * 0.32).toFixed(1)} ${circumference.toFixed(1)}`}
      />
    </svg>
  );
}

interface ThinkingIndicatorProps {
  isCanvas?: boolean;
  isImageGen?: boolean;
}

/**
 * Clean light inline thinking indicator: steady HD ring spinner + crisp English label.
 */
export function ThinkingIndicator({
  isCanvas = false,
  isImageGen = false,
}: ThinkingIndicatorProps) {
  const label = isCanvas
    ? 'Building website'
    : isImageGen
      ? 'Generating image'
      : 'Thinking';

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2.5 py-1 text-[0.92rem] font-semibold text-[#347C00]"
    >
      <HdRingSpinner size={23} strokeWidth={3.6} />
      <span className="leading-[1.4]">{label}</span>
    </div>
  );
}
