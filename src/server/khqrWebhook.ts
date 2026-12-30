import type { Request, Response } from 'express';
import {
  KHQR_EXPIRED_CANCEL_GRACE_MS,
  retrieveKhqrPayment,
  verifyKhqrWebhookSignature,
  type KhqrPaymentRecord,
} from './khqrpay.ts';
import type { PaymentStore } from './paymentStore.ts';

export interface KhqrWebhookHandlerDeps {
  store: PaymentStore;
  getSigningSecret: () => string | undefined;
  getExpectedLivemode: () => boolean;
  getNowSeconds?: () => number;
}

/**
 * Evaluates whether an expired order is safe to cancel/refund irreversibly.
 * Enforces Requirement 8:
 * - Wait at least 70 minutes after `expires_at`.
 * - Re-read payment via GET /v1/payments/:id.
 * - Act ONLY if status is still `expired` AND `monitoring_gap !== true`.
 */
export async function canSafelyCancelExpiredPayment(opts: {
  secretKey: string;
  paymentId: string;
  expiresAtIso: string | null | undefined;
  nowMs?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ allowed: boolean; reason: string; payment?: KhqrPaymentRecord }> {
  const nowMs = opts.nowMs ?? Date.now();
  const expiresMs = opts.expiresAtIso ? Date.parse(opts.expiresAtIso) : NaN;
  if (!Number.isFinite(expiresMs)) {
    return { allowed: false, reason: 'Missing or invalid expires_at timestamp.' };
  }
  if (nowMs - expiresMs < KHQR_EXPIRED_CANCEL_GRACE_MS) {
    return {
      allowed: false,
      reason: 'Must wait at least 70 minutes after expires_at before irreversible cancellation.',
    };
  }
  const latest = await retrieveKhqrPayment({
    secretKey: opts.secretKey,
    paymentId: opts.paymentId,
    baseUrl: opts.baseUrl,
    fetchImpl: opts.fetchImpl,
  });
  if (latest.monitoring_gap === true) {
    return {
      allowed: false,
      reason: 'KHQRPay reported monitoring_gap=true; manual reconciliation required.',
      payment: latest,
    };
  }
  if (latest.status !== 'expired') {
    return {
      allowed: false,
      reason: `Payment status is "${String(latest.status ?? 'unknown')}", not "expired".`,
      payment: latest,
    };
  }
  return { allowed: true, reason: 'Safe to cancel expired order.', payment: latest };
}

/**
 * Creates the raw-body Express handler for `POST /api/webhooks/khqrpay`.
 * MUST be mounted with `express.raw({ type: 'application/json', limit: '32kb' })`
 * BEFORE `express.json()` so HMAC-SHA256 verification uses the exact raw bytes.
 */
export function createKhqrWebhookHandler(deps: KhqrWebhookHandlerDeps) {
  return async (req: Request, res: Response): Promise<void> => {
    const signingSecret = deps.getSigningSecret();
    const nowSeconds = deps.getNowSeconds ? deps.getNowSeconds() : Math.floor(Date.now() / 1000);

    // Requirement 1: require raw request body Buffer
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : typeof req.body === 'string'
        ? Buffer.from(req.body, 'utf8')
        : null;

    if (!rawBody) {
      res.status(400).json({ error: 'Webhook endpoint requires raw request body.' });
      return;
    }

    // Requirements 2 & 3: verify signature with constant-time HMAC-SHA256 + 5-min skew check
    const signatureHeader = req.get('x-khqrpay-signature') ?? req.get('X-KHQRPay-Signature');
    const sigCheck = verifyKhqrWebhookSignature(rawBody, signatureHeader, signingSecret, nowSeconds);
    if (!sigCheck.valid) {
      res.status(sigCheck.status).json({ error: sigCheck.error ?? 'Invalid signature.' });
      return;
    }

    let event: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody.toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        res.status(400).json({ error: 'Invalid webhook JSON payload.' });
        return;
      }
      event = parsed as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'Invalid webhook JSON payload.' });
      return;
    }

    const eventId = typeof event.id === 'string' ? event.id.trim() : '';
    const eventType = typeof event.type === 'string' ? event.type.trim() : '';
    if (!eventId || !eventType) {
      res.status(400).json({ error: 'Webhook event missing required id or type.' });
      return;
    }

    const livemode = event.livemode === true;
    const isTestEvent = event.test === true;
    const expectedLivemode = deps.getExpectedLivemode();

    // Requirement 7: return 2xx and fulfil NOTHING if mode mismatches or test===true
    if (isTestEvent || livemode !== expectedLivemode) {
      res.status(200).json({
        received: true,
        ignored: true,
        reason: isTestEvent ? 'test_event' : 'mode_mismatch',
      });
      return;
    }

    const dataObj =
      event.data && typeof event.data === 'object' ? (event.data as Record<string, unknown>) : {};
    const paymentObj =
      dataObj.payment && typeof dataObj.payment === 'object'
        ? (dataObj.payment as Record<string, unknown>)
        : {};

    const paymentId = typeof paymentObj.id === 'string' ? paymentObj.id.trim() : null;
    const referenceId =
      typeof paymentObj.reference_id === 'string' ? paymentObj.reference_id.trim() : null;
    const paymentStatus =
      typeof paymentObj.status === 'string' ? paymentObj.status.trim().toLowerCase() : null;
    const amount =
      typeof paymentObj.amount === 'number' || typeof paymentObj.amount === 'string'
        ? paymentObj.amount
        : null;
    const currency = typeof paymentObj.currency === 'string' ? paymentObj.currency.trim() : null;
    const requestedAmount =
      typeof paymentObj.requested_amount === 'number' ||
      typeof paymentObj.requested_amount === 'string'
        ? paymentObj.requested_amount
        : null;
    const requestedCurrency =
      typeof paymentObj.requested_currency === 'string'
        ? paymentObj.requested_currency.trim()
        : null;
    const late = paymentObj.late === true;

    // Requirements 4, 5, 6, 8: atomically commit event id + order/payment update before returning 2xx
    try {
      const result = await deps.store.commitWebhookEventAtomic({
        eventId,
        eventType,
        paymentId,
        referenceId,
        livemode,
        test: isTestEvent,
        paymentStatus,
        amount,
        currency,
        requestedAmount,
        requestedCurrency,
        late,
        receivedAt: new Date(nowSeconds * 1000).toISOString(),
      });

      res.status(200).json({
        received: true,
        duplicate: result.duplicate,
        outcome: result.outcome,
      });
    } catch (err) {
      // Requirement 4: return 5xx on storage failure so KHQRPay retries delivery
      res.status(500).json({
        error: 'Failed to persist webhook event.',
        detail: err instanceof Error ? err.message : 'storage_error',
      });
    }
  };
}
