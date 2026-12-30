export type PlanId = 'pro_1m' | 'pro_6m' | 'pro_1y';

export interface SubscriptionPlan {
  id: PlanId;
  label: string;
  durationMonths: number;
  durationDays: number;
  amountUsd: number;
  currency: 'USD';
  monthlyEquivalentUsd: number;
  savingsNote?: string;
  recommended?: boolean;
}

export const PRO_PLANS: readonly SubscriptionPlan[] = [
  {
    id: 'pro_1m',
    label: '1 Month',
    durationMonths: 1,
    durationDays: 30,
    amountUsd: 6,
    currency: 'USD',
    monthlyEquivalentUsd: 6,
  },
  {
    id: 'pro_6m',
    label: '6 Months',
    durationMonths: 6,
    durationDays: 180,
    amountUsd: 25,
    currency: 'USD',
    monthlyEquivalentUsd: 4.17,
    savingsNote: 'Save $11',
    recommended: true,
  },
  {
    id: 'pro_1y',
    label: '1 Year',
    durationMonths: 12,
    durationDays: 365,
    amountUsd: 48,
    currency: 'USD',
    monthlyEquivalentUsd: 4,
    savingsNote: 'Save $24',
  },
] as const;

export const PRO_BENEFITS_EN: readonly string[] = [
  'Stronger Pro AI brain with deeper step-by-step reasoning across coding, math, and research.',
  'Priority website security audits and multi-file PDF/code analysis with automatic syntax verification.',
  'Exact geometric & scientific infographic generation with interactive quizzes and flashcards.',
  'Glowing PRO ring badge on your profile logo across the workspace.',
  'Instant automated activation once your ABA KHQR payment is verified.',
] as const;

export const ADMIN_EMAILS: readonly string[] = [
  'rokikacambo@gmail.com',
  'swen93562@gmail.com',
  'bong93613@gmail.com',
] as const;

const ADMIN_EMAIL_SET = new Set(ADMIN_EMAILS.map((e) => e.toLowerCase()));

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (email.length < 5 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function isAdminEmail(raw: string): boolean {
  if (!raw) return false;
  return ADMIN_EMAIL_SET.has(normalizeEmail(raw));
}

export function getPlanById(planId: string): SubscriptionPlan | undefined {
  return PRO_PLANS.find((plan) => plan.id === planId);
}

export function isProActive(
  user: { isAdmin?: boolean; proExpiresAt?: string | null } | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (!user.proExpiresAt) return false;
  const expiryMs = Date.parse(user.proExpiresAt);
  if (!Number.isFinite(expiryMs)) return false;
  return expiryMs > nowMs;
}

export function computeExtendedProExpiry(
  currentExpiresAt: string | null | undefined,
  durationDays: number,
  nowMs: number = Date.now()
): string {
  const currentMs = currentExpiresAt ? Date.parse(currentExpiresAt) : NaN;
  const baseMs = Number.isFinite(currentMs) && currentMs > nowMs ? currentMs : nowMs;
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
}

export function amountsMatch(expected: number, actual: unknown): boolean {
  const numericActual =
    typeof actual === 'number'
      ? actual
      : typeof actual === 'string' && actual.trim() !== ''
        ? Number(actual)
        : NaN;
  if (!Number.isFinite(numericActual) || !Number.isFinite(expected)) return false;
  return Math.round(expected * 100) === Math.round(numericActual * 100);
}

/**
 * Shared single-source-of-truth gate for assistant modes:
 * Only verified active Pro subscribers and owner Admins may use 'deep' (Pro) mode.
 */
export function canUseAssistantMode(mode: string, hasProAccess: boolean): boolean {
  if (mode === 'deep') return Boolean(hasProAccess);
  return true;
}

/**
 * Prevents non-Pro accounts from receiving Pro-tier 'high' reasoning depth
 * even when Auto mode routes a complex prompt to deep analysis.
 */
export function capThinkingLevelForTier<T extends 'minimal' | 'low' | 'medium' | 'high'>(
  level: T,
  hasProAccess: boolean
): 'minimal' | 'low' | 'medium' | 'high' {
  if (!hasProAccess && level === 'high') return 'medium';
  return level;
}

