import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, ExternalLink, QrCode, ShieldCheck, X } from 'lucide-react';
import {
  PRO_BENEFITS_EN,
  PRO_PLANS,
  type PlanId,
} from '../utils/plans';
import { sanitizeSafeUrl } from '../utils/solutionParser';
import type { AuthenticatedUser } from './AuthModal';

interface ActiveOrder {
  id: string;
  planId: PlanId;
  status: string;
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
  user: AuthenticatedUser | null;
  token: string | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onUserUpdated: (user: AuthenticatedUser) => void;
}

function formatCountdown(expiresAtIso: string | null, nowMs: number): string | null {
  if (!expiresAtIso) return null;
  const endMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(endMs)) return null;
  const remainingSec = Math.max(0, Math.floor((endMs - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function ProUpgradeModal({
  open,
  user,
  token,
  onClose,
  onRequireLogin,
  onUserUpdated,
}: ProUpgradeModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('pro_6m');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const selectedPlan = useMemo(
    () => PRO_PLANS.find((p) => p.id === selectedPlanId) ?? PRO_PLANS[1],
    [selectedPlanId]
  );

  // Tick countdown clock only while displaying an active QR order with expiresAt
  useEffect(() => {
    if (!open || !activeOrder?.expiresAt || activeOrder.status === 'paid') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, activeOrder?.expiresAt, activeOrder?.status]);

  // Poll server order status (NEVER grants Pro client-side; waits for webhook-verified paid status)
  useEffect(() => {
    if (!open || !activeOrder || !token || activeOrder.status === 'paid') return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/billing/orders/${encodeURIComponent(activeOrder.id)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          order?: { status: string; expiresAt?: string | null };
          user?: AuthenticatedUser;
        };
        if (cancelled) return;
        if (data.order?.status && data.order.status !== activeOrder.status) {
          setActiveOrder((prev) =>
            prev
              ? { ...prev, status: data.order!.status, expiresAt: data.order!.expiresAt ?? prev.expiresAt }
              : prev
          );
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
    }, 3500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [open, activeOrder, token, onUserUpdated]);

  if (!open) return null;

  const countdown = activeOrder ? formatCountdown(activeOrder.expiresAt, nowMs) : null;
  const safeCheckoutUrl = activeOrder?.checkoutUrl ? sanitizeSafeUrl(activeOrder.checkoutUrl) : null;
  const safeQrSvgUrl = activeOrder?.qrCardSvgUrl ? sanitizeSafeUrl(activeOrder.qrCardSvgUrl) : null;

  const handleCheckout = async () => {
    setError(null);
    if (!user || !token) {
      onClose();
      onRequireLogin();
      return;
    }
    if (user.isAdmin) {
      setError('Your owner account already includes full Pro access for free.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId: selectedPlan.id }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: ActiveOrder;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setError(data.error || 'Could not start KHQR checkout right now.');
        return;
      }
      setActiveOrder(data.order);
      setNowMs(Date.now());
    } catch {
      setError('Network error while connecting to KHQRPay. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetCheckout = () => {
    setActiveOrder(null);
    setError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0F172A]/45 backdrop-blur-[3px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zyro-pro-title"
    >
      <div className="relative w-full max-w-[680px] rounded-[28px] bg-white border border-[#E5E7EB] shadow-[0_24px_64px_rgba(15,23,42,0.24)] p-5 sm:p-7 my-auto max-h-[94dvh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Pro upgrade dialog"
          className="absolute right-4 top-4 w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-10 space-y-1">
          <h2
            id="zyro-pro-title"
            className="text-[1.45rem] sm:text-[1.65rem] font-extrabold tracking-[-0.025em] text-[#0F172A] [text-wrap:balance]"
          >
            Upgrade to ZYROAI Pro
          </h2>
          <p className="text-[0.88rem] text-[#4B5563]">
            {user?.isAdmin
              ? 'Your owner account already has full Pro access enabled for free.'
              : 'Choose your plan and pay securely by ABA KHQR scan-to-pay.'}
          </p>
        </div>

        {!activeOrder ? (
          <>
            {/* 3 Pricing Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
              {PRO_PLANS.map((plan) => {
                const isSelected = plan.id === selectedPlanId;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(plan.id);
                      setError(null);
                    }}
                    className={`relative rounded-2xl p-4 text-left border-2 transition-colors cursor-pointer flex flex-col gap-2 ${
                      isSelected
                        ? 'border-[#0284C7] bg-[#F0F9FF] shadow-[0_6px_18px_rgba(2,132,199,0.12)]'
                        : 'border-[#E5E7EB] bg-white hover:border-[#BAE6FD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.88rem] font-bold text-[#0F172A]">
                        {plan.label}
                      </span>
                      {plan.recommended && (
                        <span className="text-[0.68rem] font-bold text-[#0369A1]">
                          Popular
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span className="text-[1.85rem] font-extrabold leading-none text-[#0F172A]">
                        ${plan.amountUsd}
                      </span>
                      <span className="text-[0.78rem] text-[#6B7280]">USD</span>
                    </div>

                    <div className="text-[0.76rem] text-[#4B5563] tabular-nums">
                      ${plan.monthlyEquivalentUsd}/mo
                      {plan.savingsNote ? ` · ${plan.savingsNote}` : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[0.83rem] text-[#991B1B]"
              >
                {error}
              </div>
            )}

            {/* Primary Checkout Button */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3">
              {user?.isAdmin ? (
                <>
                  <div className="h-11 px-6 rounded-xl text-[0.92rem] font-bold inline-flex items-center justify-center gap-2 bg-[#ECFDF5] border-2 border-[#6EE7B7] text-[#065F46] whitespace-nowrap">
                    <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                    <span>Admin Access Active</span>
                  </div>
                  <span className="text-[0.8rem] text-[#4B5563]">
                    Free owner access — no payment needed.
                  </span>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCheckout}
                    className="btn-hd-primary h-11 px-6 rounded-xl text-[0.92rem] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-55"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {loading
                        ? 'Creating KHQR…'
                        : `Pay $${selectedPlan.amountUsd} with KHQR`}
                    </span>
                  </button>
                  <span className="text-[0.78rem] text-[#6B7280]">
                    {user
                      ? 'Verified via KHQRPay server webhook.'
                      : 'Sign in required to link your Pro subscription.'}
                  </span>
                </>
              )}
            </div>

            {/* English Benefits List Directly Underneath Payment Box */}
            <div className="mt-6 pt-5 border-t border-[#E5E7EB] space-y-3">
              <h3 className="text-[0.92rem] font-bold text-[#0F172A]">
                What is included in ZYROAI Pro
              </h3>
              <ul className="space-y-2">
                {PRO_BENEFITS_EN.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-[0.85rem] text-[#374151] leading-[1.5]">
                    <Check
                      className="w-4 h-4 text-[#46A302] shrink-0 mt-0.5 stroke-[2.5]"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[0.75rem] text-[#6B7280] pt-1">
                Payments are processed in real time using Cambodian ABA KHQR (KHQRPay). Pro unlocks automatically once our server verifies the signed payment webhook.
              </p>
            </div>
          </>
        ) : (
          /* Active KHQR Checkout View */
          <div className="mt-5 space-y-4">
            {activeOrder.status === 'paid' ? (
              <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-5 text-center space-y-2">
                <ShieldCheck className="w-9 h-9 text-[#16A34A] mx-auto" aria-hidden="true" />
                <h3 className="text-[1.1rem] font-bold text-[#14532D]">
                  ZYROAI Pro is Active
                </h3>
                <p className="text-[0.86rem] text-[#166534]">
                  Your KHQRPay payment was verified by the server. Enjoy deeper Pro AI reasoning and your PRO profile ring.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-hd-primary h-10 px-6 rounded-xl text-[0.88rem] mt-2 cursor-pointer"
                >
                  Continue to ZYROAI
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#BAE6FD] bg-[#F8FAFC] p-5 flex flex-col items-center text-center gap-3">
                <div className="text-[0.88rem] font-bold text-[#0F172A] tabular-nums">
                  Scan to pay {String(activeOrder.displayAmount ?? activeOrder.expectedAmount)}{' '}
                  {activeOrder.displayCurrency ?? activeOrder.expectedCurrency}
                </div>
                {activeOrder.conversionRate !== null &&
                  activeOrder.requestedAmount !== null &&
                  activeOrder.requestedCurrency !== null && (
                    <p className="text-[0.76rem] text-[#4B5563] tabular-nums">
                      Converted from {String(activeOrder.requestedAmount)}{' '}
                      {activeOrder.requestedCurrency} (rate {String(activeOrder.conversionRate)})
                    </p>
                  )}

                {safeQrSvgUrl && (
                  <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3 shadow-sm">
                    <img
                      src={safeQrSvgUrl}
                      alt="ABA KHQR payment code"
                      referrerPolicy="no-referrer"
                      className="w-56 h-auto mx-auto"
                    />
                  </div>
                )}

                {countdown && (
                  <div className="inline-flex items-center gap-1.5 text-[0.8rem] font-semibold text-[#0369A1] tabular-nums">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {countdown === '0:00' ? 'QR expired — generate a new code' : `Expires in ${countdown}`}
                    </span>
                  </div>
                )}

                <p className="text-[0.8rem] text-[#4B5563] max-w-sm">
                  Waiting for KHQRPay server webhook confirmation. Your account upgrades automatically once payment completes.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {safeCheckoutUrl && (
                    <a
                      href={safeCheckoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-liquid-glass h-9 px-4 text-[0.82rem] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Open Hosted Checkout</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={resetCheckout}
                    className="btn-liquid-glass h-9 px-4 text-[0.82rem] cursor-pointer whitespace-nowrap"
                  >
                    Choose Different Plan
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
