import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { PRO_BENEFITS_EN, PRO_PLANS, type PlanId } from '../utils/plans';
import { sanitizeSafeUrl } from '../utils/solutionParser';
import { WELCOME_COPY, type UiLang } from '../utils/i18n';
import type { AuthenticatedUser } from './AuthModal';
import { AsciiWaveCanvas } from './AsciiWaveCanvas';
import { LanguageToggleButton } from './FlagIcons';
import { ZyroLogo } from './ZyroLogo';

interface ActiveOrder {
  id: string;
  planId: PlanId;
  status: string;
  scannedAt?: string | null;
  expectedAmount: number;
  expectedCurrency: string;
  paymentId: string | null;
  checkoutUrl: string | null;
  qrString: string | null;
  qrCardSvgUrl: string | null;
  conversionRate: number | string | null;
  requestedAmount: number | string | null;
  requestedCurrency: string | null;
  displayAmount: number | string | null;
  displayCurrency: string | null;
  expiresAt: string | null;
}

interface ProUpgradeModalProps {
  open: boolean;
  lang?: UiLang;
  onChangeLang?: (lang: UiLang) => void;
  user: AuthenticatedUser | null;
  token: string | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onUserUpdated: (user: AuthenticatedUser) => void;
}

function getCountdownInfo(
  expiresAtIso: string | null,
  createdAtMs: number,
  nowMs: number
): { label: string; expired: boolean; progress: number } | null {
  if (!expiresAtIso) return null;
  const endMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(endMs)) return null;
  const totalMs = Math.max(1000, endMs - createdAtMs);
  const remainingMs = Math.max(0, endMs - nowMs);
  const remainingSec = Math.floor(remainingMs / 1000);
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return {
    label: `${mins}:${String(secs).padStart(2, '0')}`,
    expired: remainingMs <= 0,
    progress: Math.max(0, Math.min(1, remainingMs / totalMs)),
  };
}

function formatMoney(amount: number | string, currency: string): string {
  const num = typeof amount === 'number' ? amount : Number(amount);
  const upper = currency.toUpperCase();
  if (!Number.isFinite(num)) return `${String(amount)} ${upper}`;
  if (upper === 'USD') return `$${num.toFixed(2)}`;
  if (upper === 'KHR') return `${Math.round(num).toLocaleString('en-US')} ៛`;
  return `${num.toFixed(2)} ${upper}`;
}

export function ProUpgradeModal({
  open,
  lang = 'en',
  onChangeLang,
  user,
  token,
  onClose,
  onRequireLogin,
  onUserUpdated,
}: ProUpgradeModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('pro_6m');
  const [loading, setLoading] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const orderStartMsRef = useRef<number>(Date.now());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isKm = lang === 'km';
  const benefitsList = isKm ? WELCOME_COPY.km.proBenefits : PRO_BENEFITS_EN;

  const selectedPlan = useMemo(
    () => PRO_PLANS.find((p) => p.id === selectedPlanId) ?? PRO_PLANS[1],
    [selectedPlanId]
  );

  const activePlan = useMemo(
    () => PRO_PLANS.find((p) => p.id === activeOrder?.planId) ?? selectedPlan,
    [activeOrder?.planId, selectedPlan]
  );

  // Smooth countdown clock while QR checkout is open
  useEffect(() => {
    if (!open || !activeOrder?.expiresAt || activeOrder.status === 'paid') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, activeOrder?.expiresAt, activeOrder?.status]);

  // Fast 2s polling for live scanned notification & webhook-verified paid activation
  // (NEVER activates Pro client-side; waits for server-verified paid status)
  useEffect(() => {
    if (!open || !activeOrder || !user || activeOrder.status === 'paid') return;
    let cancelled = false;
    const poll = async () => {
      try {
        const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`/api/billing/orders/${encodeURIComponent(activeOrder.id)}`, {
          credentials: 'include',
          headers,
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          order?: { status: string; scannedAt?: string | null; expiresAt?: string | null };
          user?: AuthenticatedUser;
        };
        if (cancelled) return;
        if (data.order) {
          setActiveOrder((prev) => {
            if (!prev) return prev;
            const nextStatus = data.order!.status ?? prev.status;
            const nextScanned = data.order!.scannedAt ?? prev.scannedAt ?? null;
            const nextExpires = data.order!.expiresAt ?? prev.expiresAt;
            if (
              nextStatus === prev.status &&
              nextScanned === (prev.scannedAt ?? null) &&
              nextExpires === prev.expiresAt
            ) {
              return prev;
            }
            return {
              ...prev,
              status: nextStatus,
              scannedAt: nextScanned,
              expiresAt: nextExpires,
            };
          });
        }
        if (data.user) {
          onUserUpdated(data.user);
        }
      } catch {
        // Ignore transient poll errors
      }
    };
    const id = window.setInterval(() => {
      void poll();
    }, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [open, activeOrder?.id, activeOrder?.status, user?.id, token, onUserUpdated]);

  if (!open) return null;

  const countdown = activeOrder
    ? getCountdownInfo(activeOrder.expiresAt, orderStartMsRef.current, nowMs)
    : null;
  const isExpired =
    activeOrder?.status === 'expired' || Boolean(countdown?.expired && activeOrder?.status !== 'paid');
  const isScanned = Boolean(activeOrder?.scannedAt) && activeOrder?.status === 'pending' && !isExpired;
  const isPaid = activeOrder?.status === 'paid';

  const safeCheckoutUrl = activeOrder?.checkoutUrl
    ? sanitizeSafeUrl(activeOrder.checkoutUrl)
    : null;
  const safeQrSvgUrl = activeOrder?.qrCardSvgUrl
    ? sanitizeSafeUrl(activeOrder.qrCardSvgUrl)
    : null;

  const handleCheckout = async (planOverride?: PlanId) => {
    setError(null);
    if (!user) {
      onRequireLogin();
      return;
    }
    if (user.isAdmin) {
      setError(
        isKm
          ? 'គណនីម្ចាស់របស់បងមានសិទ្ធិ Pro ពេញលេញដោយឥតគិតថ្លៃរួចហើយ។'
          : 'Your owner account already includes full Pro access for free.'
      );
      return;
    }

    const planIdToUse = planOverride ?? selectedPlan.id;
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ planId: planIdToUse }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: ActiveOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setError(
          data.error ||
            (isKm
              ? 'មិនអាចបង្កើតកូដ KHQR បានទេនៅពេលនេះ។'
              : 'Could not start KHQR checkout right now.')
        );
        return;
      }
      const now = Date.now();
      orderStartMsRef.current = now;
      setNowMs(now);
      setActiveOrder({ ...data.order, scannedAt: data.order.scannedAt ?? null });
    } catch {
      setError(
        isKm
          ? 'បញ្ហាបណ្ដាញពេលភ្ជាប់ទៅ KHQRPay។ សូមព្យាយាមម្ដងទៀត។'
          : 'Network error while connecting to KHQRPay. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveQr = async () => {
    if (!safeQrSvgUrl || savingQr) return;
    setSavingQr(true);
    try {
      const res = await fetch(safeQrSvgUrl);
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zyroai-khqr-${activeOrder?.id ?? 'payment'}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      const a = document.createElement('a');
      a.href = safeQrSvgUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = `zyroai-khqr-${activeOrder?.id ?? 'payment'}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setSavingQr(false);
    }
  };

  const resetCheckout = () => {
    setActiveOrder(null);
    setError(null);
  };

  const ringRadius = 6.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (countdown?.progress ?? 1));

  return (
    <div
      className="fixed inset-0 z-50 bg-white overflow-y-auto flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyro-pro-title"
    >
      {/* Interactive drifting ASCII dot-matrix background following mouse & touch */}
      <AsciiWaveCanvas className="z-0" />

      {/* Minimal Floating Header */}
      <header className="relative z-10 h-[54px] sm:h-[60px] shrink-0 px-3 sm:px-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-full border border-slate-200/90 bg-white/85 backdrop-blur-md hover:bg-white text-[#0F172A] text-[0.78rem] sm:text-[0.84rem] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors shadow-[0_2px_8px_rgba(15,23,42,0.06)] whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>{isKm ? 'ត្រឡប់' : 'Back'}</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {onChangeLang && (
            <LanguageToggleButton
              lang={lang}
              onToggle={onChangeLang}
              className="h-8 sm:h-9 px-2 rounded-full bg-white/85 backdrop-blur-md shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
            />
          )}
          <div className="hidden sm:flex items-center px-2.5 py-1 rounded-full bg-white/80 backdrop-blur-md border border-slate-200/70">
            <ZyroLogo size="sm" />
          </div>
        </div>
      </header>

      {/* Main Content Floating Above Animated Canvas */}
      <main className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-3 sm:px-6 py-4 sm:py-8">
        {!activeOrder ? (
          /* Compact Plan Selection View */
          <div className="w-full max-w-[680px] space-y-4 sm:space-y-5">
            <div className="text-center space-y-1.5">
              <h1
                id="zyro-pro-title"
                className="text-[1.35rem] sm:text-[2rem] font-extrabold tracking-[-0.03em] text-[#0F172A] [text-wrap:balance]"
              >
                {isKm ? 'ដំឡើងទៅ ZYROAI Pro' : 'Upgrade to ZYROAI Pro'}
              </h1>
              <p className="text-[0.8rem] sm:text-[0.92rem] text-slate-600 max-w-md mx-auto leading-[1.5]">
                {user?.isAdmin
                  ? isKm
                    ? 'គណនីម្ចាស់របស់បងមានសិទ្ធិ Pro ពេញលេញឥតគិតថ្លៃ។'
                    : 'Your owner account already has full Pro access enabled for free.'
                  : isKm
                    ? 'ជ្រើសកញ្ចប់ ហើយស្កេនបង់ប្រាក់ភ្លាមៗតាម ABA KHQR។'
                    : 'Choose a plan and scan to pay securely via ABA KHQR.'}
              </p>
            </div>

            {/* 3 Sleek Compact Plan Cards */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {PRO_PLANS.map((plan) => {
                const isSelected = plan.id === selectedPlanId;
                const planLabel = isKm
                  ? plan.id === 'pro_1m'
                    ? '1 ខែ'
                    : plan.id === 'pro_6m'
                      ? '6 ខែ'
                      : '1 ឆ្នាំ'
                  : plan.label;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(plan.id);
                      setError(null);
                    }}
                    className={`rounded-2xl p-2.5 sm:p-4 text-left border-2 transition-all cursor-pointer flex flex-col gap-1 sm:gap-2 backdrop-blur-md ${
                      isSelected
                        ? 'border-[#E1232E] bg-white/95 shadow-[0_12px_28px_-10px_rgba(225,35,46,0.28)]'
                        : 'border-slate-200/90 bg-white/85 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[0.74rem] sm:text-[0.88rem] font-bold text-[#0F172A] whitespace-nowrap">
                        {planLabel}
                      </span>
                      {plan.recommended && (
                        <span className="hidden sm:inline text-[0.68rem] font-bold text-[#E1232E]">
                          {isKm ? 'ពេញនិយម' : 'Popular'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-0.5 tabular-nums">
                      <span className="text-[1.35rem] sm:text-[1.95rem] font-extrabold leading-none text-[#0F172A]">
                        ${plan.amountUsd}
                      </span>
                    </div>

                    <div className="text-[0.64rem] sm:text-[0.76rem] text-slate-500 tabular-nums leading-tight">
                      ${plan.monthlyEquivalentUsd}/{isKm ? 'ខែ' : 'mo'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Frosted Action + Benefits Card */}
            <div className="rounded-[22px] bg-white/92 backdrop-blur-md border border-slate-200/90 p-4 sm:p-6 shadow-[0_16px_44px_-18px_rgba(15,23,42,0.12)] space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[0.78rem] sm:text-[0.84rem] text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                {user?.isAdmin ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full">
                    <div className="h-10 sm:h-11 px-5 rounded-xl text-[0.84rem] sm:text-[0.9rem] font-bold inline-flex items-center justify-center gap-2 bg-[#ECFDF5] border border-[#6EE7B7] text-[#065F46] whitespace-nowrap">
                      <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                      <span>{isKm ? 'សិទ្ធិម្ចាស់ Pro សកម្ម' : 'Admin Access Active'}</span>
                    </div>
                    <span className="text-[0.76rem] sm:text-[0.82rem] text-slate-600 truncate">
                      {user.email}
                    </span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleCheckout()}
                      className="h-11 px-6 rounded-xl bg-[#E1232E] hover:bg-[#C81B25] active:scale-[0.985] text-white text-[0.86rem] sm:text-[0.94rem] font-bold inline-flex items-center justify-center gap-2 shadow-[0_10px_22px_-8px_rgba(225,35,46,0.52)] transition-all cursor-pointer whitespace-nowrap disabled:opacity-55"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <QrCode className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {loading
                          ? isKm
                            ? 'កំពុងបង្កើត KHQR…'
                            : 'Creating KHQR…'
                          : isKm
                            ? `បង់ $${selectedPlan.amountUsd} តាម KHQR`
                            : `Pay $${selectedPlan.amountUsd} with KHQR`}
                      </span>
                    </button>
                    <p className="text-[0.74rem] sm:text-[0.8rem] text-slate-500 text-center sm:text-right truncate">
                      {user
                        ? isKm
                          ? `ភ្ជាប់ជាមួយ ${user.email}`
                          : `Linked to ${user.email}`
                        : isKm
                          ? 'សូមចូលគណនីជាមុនដើម្បីភ្ជាប់ Pro'
                          : 'Sign in required to link Pro.'}
                    </p>
                  </>
                )}
              </div>

              <div className="pt-3.5 border-t border-slate-100 space-y-2">
                <h2 className="text-[0.82rem] sm:text-[0.9rem] font-bold text-[#0F172A]">
                  {isKm ? 'អត្ថប្រយោជន៍ក្នុង ZYROAI Pro' : 'Included in ZYROAI Pro'}
                </h2>
                <ul className="space-y-1.5 sm:space-y-2">
                  {benefitsList.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2 text-[0.76rem] sm:text-[0.84rem] text-slate-700 leading-[1.5]"
                    >
                      <Check
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#059669] shrink-0 mt-[3px] stroke-[2.5]"
                        aria-hidden="true"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : isPaid ? (
          /* Celebratory Verified Paid Screen */
          <div className="w-full max-w-[340px] rounded-[24px] bg-white/95 backdrop-blur-md border border-emerald-200 shadow-[0_24px_60px_-18px_rgba(5,150,105,0.22)] p-6 sm:p-7 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#ECFDF5] border border-emerald-200 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8 text-[#059669]" aria-hidden="true" />
            </div>
            <h2
              id="zyro-pro-title"
              className="text-[1.2rem] sm:text-[1.35rem] font-extrabold text-[#064E3B]"
            >
              {isKm ? 'ZYROAI Pro សកម្មហើយ!' : 'ZYROAI Pro is Active!'}
            </h2>
            <p className="text-[0.82rem] sm:text-[0.88rem] text-[#065F46] leading-[1.55]">
              {isKm
                ? 'ការបង់ប្រាក់ KHQR របស់បងត្រូវបានផ្ទៀងផ្ទាត់រួចរាល់។ សូមរីករាយជាមួយសមត្ថភាព Pro!'
                : 'Your KHQRPay payment was verified by the server. Enjoy stronger Pro AI reasoning and your PRO ring.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-zyro-blue h-10 sm:h-11 px-6 rounded-xl text-[0.86rem] sm:text-[0.92rem] mt-1 cursor-pointer w-full"
            >
              {isKm ? 'ត្រឡប់ទៅ ZYROAI' : 'Back to ZYROAI'}
            </button>
          </div>
        ) : (
          /* Signature Centered Authentic KHQR Card (inspired by screenshot + upgraded) */
          <div className="w-full flex flex-col items-center gap-3 sm:gap-3.5">
            {/* Live Scanned Alert Banner directly above the QR card */}
            {isScanned && (
              <div
                role="status"
                aria-live="polite"
                className="w-full max-w-[310px] rounded-2xl bg-[#FFFBEB]/95 backdrop-blur-md border border-[#FCD34D] shadow-[0_10px_28px_-12px_rgba(217,119,6,0.3)] px-3.5 py-2.5 flex items-center gap-2.5 text-left"
              >
                <Loader2
                  className="w-4 h-4 text-[#D97706] animate-spin shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <div className="text-[0.78rem] font-extrabold text-[#92400E]">
                    {isKm ? 'បានស្កេនរួចរាល់' : 'QR Code Scanned'}
                  </div>
                  <div className="text-[0.7rem] text-[#B45309] mt-0.5">
                    {isKm
                      ? 'កំពុងរង់ចាំធនាគារផ្ទៀងផ្ទាត់ការទូទាត់…'
                      : 'Waiting for bank payment verification…'}
                  </div>
                </div>
              </div>
            )}

            {/* Single Authentic KHQR Ticket Card (never double-nested!) */}
            {safeQrSvgUrl ? (
              <div className="relative w-full max-w-[252px] sm:max-w-[304px] rounded-[20px] shadow-[0_26px_70px_-18px_rgba(15,23,42,0.22),0_2px_10px_rgba(15,23,42,0.06)] overflow-hidden bg-white">
                <h2 id="zyro-pro-title" className="sr-only">
                  {isKm ? 'ស្កេនទូទាត់ ABA KHQR' : 'Scan to pay with ABA KHQR'}
                </h2>

                {/* Real KHQRPay SVG card rendered directly once */}
                <img
                  src={safeQrSvgUrl}
                  alt="ABA KHQR payment code"
                  referrerPolicy="no-referrer"
                  className={`w-full h-auto block transition-all duration-300 ${
                    isScanned || isExpired ? 'blur-[7px] scale-[0.98] opacity-40 select-none' : ''
                  }`}
                />

                {/* Live circular countdown ring floated neatly inside top-right of red KHQR header */}
                {countdown && (
                  <div className="absolute top-[2.8%] right-[4.5%] flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#B91C26]/70 backdrop-blur-xs text-white text-[0.7rem] sm:text-[0.74rem] font-bold tabular-nums leading-none pointer-events-none">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 18 18"
                      className="-rotate-90 shrink-0"
                      aria-hidden="true"
                    >
                      <circle
                        cx="9"
                        cy="9"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.3)"
                        strokeWidth="2"
                      />
                      <circle
                        cx="9"
                        cy="9"
                        r={ringRadius}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        strokeLinecap="round"
                        className="transition-[stroke-dashoffset] duration-700 linear"
                      />
                    </svg>
                    <span>{countdown.label}</span>
                  </div>
                )}

                {/* Frosted Blurred Scanned Overlay */}
                {isScanned && (
                  <div className="absolute inset-x-0 bottom-0 top-[34%] flex flex-col items-center justify-center p-4">
                    <div className="rounded-2xl bg-white/94 backdrop-blur-md border border-slate-200 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] px-4 py-3.5 text-center flex flex-col items-center gap-1.5 max-w-[205px]">
                      <div className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                        <Loader2 className="w-4.5 h-4.5 animate-spin" aria-hidden="true" />
                      </div>
                      <div className="text-[0.95rem] font-extrabold text-[#0F172A]">
                        {isKm ? 'បានស្កេន' : 'Scanned'}
                      </div>
                      <div className="text-[0.72rem] font-medium text-slate-600 leading-[1.4]">
                        {isKm ? 'កំពុងរង់ចាំការផ្ទៀងផ្ទាត់…' : 'Waiting for verification…'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Expired Overlay */}
                {isExpired && (
                  <div className="absolute inset-x-0 bottom-0 top-[34%] flex flex-col items-center justify-center p-4">
                    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-rose-200 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] px-4 py-3.5 text-center flex flex-col items-center gap-2 max-w-[205px]">
                      <div className="text-[0.9rem] font-extrabold text-[#991B1B]">
                        {isKm ? 'QR ផុតកំណត់' : 'QR Expired'}
                      </div>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleCheckout(activeOrder.planId)}
                        className="h-8 px-3.5 rounded-full bg-[#E1232E] hover:bg-[#C81B25] text-white text-[0.76rem] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isKm ? 'បង្កើត QR ថ្មី' : 'New QR'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Fallback Single KHQR Ticket Card when provider returns only checkoutUrl */
              <div className="w-full max-w-[252px] sm:max-w-[304px] rounded-[20px] bg-white shadow-[0_26px_70px_-18px_rgba(15,23,42,0.22),0_2px_10px_rgba(15,23,42,0.06)] border border-slate-200/80 overflow-hidden relative">
                <div className="relative h-[44px] sm:h-[48px] bg-[#E1232E] flex items-center justify-center px-4">
                  <span
                    id="zyro-pro-title"
                    className="text-white font-extrabold tracking-[0.14em] text-[1.08rem] sm:text-[1.12rem] leading-none select-none font-sans"
                  >
                    KHQR
                  </span>
                  {countdown && (
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1 text-white text-[0.74rem] font-bold tabular-nums">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 18 18"
                        className="-rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="9"
                          cy="9"
                          r={ringRadius}
                          fill="none"
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="2"
                        />
                        <circle
                          cx="9"
                          cy="9"
                          r={ringRadius}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          strokeLinecap="round"
                          className="transition-[stroke-dashoffset] duration-700 linear"
                        />
                      </svg>
                      <span>{countdown.label}</span>
                    </div>
                  )}
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    className="absolute right-0 -bottom-[22px] text-[#E1232E] pointer-events-none"
                    aria-hidden="true"
                  >
                    <path d="M0 0 L24 0 L24 24 Z" fill="currentColor" />
                  </svg>
                </div>

                <div className="px-4 sm:px-5 pt-3.5 sm:pt-4 pb-3 sm:pb-3.5 text-left">
                  <div className="text-[0.72rem] font-semibold text-slate-500 tracking-wide">
                    ZYROAI Pro ·{' '}
                    {isKm
                      ? activePlan.id === 'pro_1m'
                        ? '1 ខែ'
                        : activePlan.id === 'pro_6m'
                          ? '6 ខែ'
                          : '1 ឆ្នាំ'
                      : activePlan.label}
                  </div>
                  <div className="mt-0.5 text-[1.45rem] sm:text-[1.6rem] font-extrabold text-[#0F172A] tracking-[-0.03em] leading-tight tabular-nums">
                    {formatMoney(
                      activeOrder.displayAmount ?? activeOrder.expectedAmount,
                      activeOrder.displayCurrency ?? activeOrder.expectedCurrency
                    )}
                  </div>
                </div>

                <div className="border-t border-dashed border-slate-300/90" />

                <div className="px-4 sm:px-5 py-6 flex items-center justify-center bg-white">
                  <div className="w-[196px] aspect-square rounded-2xl bg-slate-50 border border-dashed border-slate-200 flex flex-col items-center justify-center gap-2 text-slate-500 text-[0.76rem] p-4 text-center">
                    <QrCode className="w-10 h-10 text-slate-400" aria-hidden="true" />
                    <span>
                      {isKm ? 'មិនអាចបង្ហាញ QR បានទេ សូមសាកម្ដងទៀត' : 'QR preview unavailable. Please retry.'}
                    </span>
                    {safeCheckoutUrl && (
                      <a
                        href={safeCheckoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 px-3 py-1 rounded-full bg-[#0A6CFF] text-white text-[0.72rem] font-semibold"
                      >
                        {isKm ? 'បន្តទៅទូទាត់' : 'Continue'}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Frosted Caption Pill Beneath QR Card */}
            <div className="px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-slate-200/70 text-[0.74rem] sm:text-[0.8rem] font-medium text-slate-600 text-center">
              {isKm
                ? 'ស្កេនតាមកម្មវិធីធនាគារណាមួយនៅកម្ពុជា'
                : 'Scan with any banking app in Cambodia'}
            </div>

            {/* Compact Centered Save QR Image Pill Button */}
            {safeQrSvgUrl && !isExpired && (
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  disabled={savingQr}
                  onClick={() => void handleSaveQr()}
                  className="h-9 px-4 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.16)] hover:bg-white hover:border-slate-300 text-[0.78rem] sm:text-[0.82rem] font-semibold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>{isKm ? 'រក្សាទុករូបភាព QR' : 'Save QR Image'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={resetCheckout}
              className="text-[0.74rem] font-semibold text-slate-500 hover:text-[#0F172A] transition-colors cursor-pointer pt-0.5"
            >
              {isKm ? 'ជ្រើសកញ្ចប់ផ្សេង' : 'Choose a different plan'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
