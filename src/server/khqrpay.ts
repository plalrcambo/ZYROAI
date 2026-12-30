import crypto from 'crypto';

export const KHQRPAY_BASE_URL = 'https://khqrpay.dev';
export const KHQR_SIGNATURE_MAX_SKEW_SECONDS = 300; // 5 minutes
export const KHQR_RETRY_SLEEP_CAP_SECONDS = 60;
export const KHQR_EXPIRED_CANCEL_GRACE_MS = 70 * 60 * 1000; // 70 minutes

export type KhqrMode = 'live' | 'test';

export interface KhqrPaymentRecord {
  id: string;
  reference_id?: string;
  status?: string;
  amount?: number | string;
  currency?: string;
  requested_amount?: number | string;
  requested_currency?: string;
  conversion_rate?: number | string;
  checkout_url?: string;
  qr_string?: string;
  expires_at?: string;
  livemode?: boolean;
  late?: boolean;
  monitoring_gap?: boolean;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface CreateKhqrPaymentInput {
  secretKey: string;
  idempotencyKey: string;
  referenceId: string;
  amount: number;
  currency: 'USD';
  metadata?: Record<string, string | number | boolean>;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  maxRetries?: number;
}

export interface CreateKhqrPaymentResult {
  payment: KhqrPaymentRecord;
  httpStatus: number;
  replayed: boolean;
  qrCardSvgUrl: string | null;
}

export class KhqrApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds: number | null;

  constructor(
    message: string,
    status: number,
    code: string = 'khqrpay_error',
    retryAfterSeconds: number | null = null
  ) {
    super(message);
    this.name = 'KhqrApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface SignatureVerificationResult {
  valid: boolean;
  status: 200 | 400 | 500;
  timestamp: number | null;
  error?: string;
}

const MAX_METADATA_KEYS = 50;
const MAX_METADATA_BYTES = 4096;
const MAX_IDEMPOTENCY_KEY_LEN = 255;

export function buildKhqrSvgCardUrl(qrString: string | undefined | null): string | null {
  if (!qrString || typeof qrString !== 'string' || !qrString.trim()) return null;
  return `${KHQRPAY_BASE_URL}/api/render/khqr/${encodeURIComponent(qrString.trim())}.svg`;
}

export function validateMetadataBounds(
  metadata: Record<string, unknown> | undefined
): Record<string, string | number | boolean> | undefined {
  if (!metadata) return undefined;
  const entries = Object.entries(metadata);
  if (entries.length > MAX_METADATA_KEYS) {
    throw new KhqrApiError(`Metadata exceeds ${MAX_METADATA_KEYS} keys.`, 400, 'invalid_metadata');
  }
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of entries) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = v;
    } else if (v !== undefined && v !== null) {
      clean[k] = String(v);
    }
  }
  if (Buffer.byteLength(JSON.stringify(clean), 'utf8') > MAX_METADATA_BYTES) {
    throw new KhqrApiError(`Metadata exceeds ${MAX_METADATA_BYTES} bytes.`, 400, 'invalid_metadata');
  }
  return clean;
}

function parseRetryAfterSeconds(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const asDate = Date.parse(trimmed);
  if (Number.isFinite(asDate)) {
    return Math.max(0, Math.ceil((asDate - Date.now()) / 1000));
  }
  return null;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function resolveExpectedLivemode(env: NodeJS.ProcessEnv = process.env): boolean {
  const explicitMode = (env.KHQRPAY_MODE ?? '').trim().toLowerCase();
  if (explicitMode === 'test' || explicitMode === 'staging') return false;
  if (explicitMode === 'live' || explicitMode === 'production') return true;
  if ((env.KHQRPAY_SECRET_KEY ?? '').startsWith('kp_test_')) return false;
  if ((env.KHQRPAY_SECRET_KEY ?? '').startsWith('kp_live_')) return true;
  return env.NODE_ENV === 'production';
}

export async function createKhqrPayment(
  input: CreateKhqrPaymentInput
): Promise<CreateKhqrPaymentResult> {
  const secretKey = input.secretKey.trim();
  if (!secretKey) {
    throw new KhqrApiError('KHQRPAY_SECRET_KEY is not configured.', 503, 'khqrpay_not_configured');
  }
  const idempotencyKey = input.idempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LEN) {
    throw new KhqrApiError(
      `Idempotency-Key must be 1 to ${MAX_IDEMPOTENCY_KEY_LEN} characters.`,
      400,
      'invalid_idempotency_key'
    );
  }
  const referenceId = String(input.referenceId).trim();
  if (!referenceId) {
    throw new KhqrApiError('reference_id is required.', 400, 'invalid_reference_id');
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new KhqrApiError('amount must be a positive number.', 400, 'invalid_amount');
  }

  const safeMetadata = validateMetadataBounds(input.metadata);
  const baseUrl = (input.baseUrl ?? KHQRPAY_BASE_URL).replace(/\/+$/, '');
  const fetchFn = input.fetchImpl ?? fetch;
  const sleepFn = input.sleepImpl ?? defaultSleep;
  const maxRetries = Math.max(0, Math.min(input.maxRetries ?? 2, 4));

  const payload = JSON.stringify({
    reference_id: referenceId,
    amount: input.amount,
    currency: input.currency,
    ...(safeMetadata ? { metadata: safeMetadata } : {}),
  });

  let lastError: KhqrApiError | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    let response: globalThis.Response;
    try {
      response = await fetchFn(`${baseUrl}/v1/payments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: payload,
      });
    } catch (networkErr) {
      lastError = new KhqrApiError(
        `Could not reach KHQRPay: ${networkErr instanceof Error ? networkErr.message : 'network error'}`,
        502,
        'khqrpay_network_error'
      );
      if (attempt < maxRetries) {
        await sleepFn(Math.min(2000, 400 * (attempt + 1)));
        continue;
      }
      throw lastError;
    }

    const rawText = await response.text();
    let parsed: Record<string, unknown> = {};
    try {
      const candidate = JSON.parse(rawText);
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as Record<string, unknown>;
      }
    } catch {
      parsed = {};
    }

    if (response.status === 201 || response.status === 200) {
      const paymentObj =
        parsed.payment && typeof parsed.payment === 'object'
          ? (parsed.payment as KhqrPaymentRecord)
          : (parsed as KhqrPaymentRecord);
      const qrCardSvgUrl = buildKhqrSvgCardUrl(
        typeof paymentObj.qr_string === 'string' ? paymentObj.qr_string : undefined
      );
      return {
        payment: paymentObj,
        httpStatus: response.status,
        replayed: response.status === 200,
        qrCardSvgUrl,
      };
    }

    const errObj =
      parsed.error && typeof parsed.error === 'object'
        ? (parsed.error as Record<string, unknown>)
        : {};
    const errCode =
      typeof errObj.code === 'string'
        ? errObj.code
        : typeof parsed.code === 'string'
          ? parsed.code
          : 'khqrpay_error';
    const errMessage =
      typeof errObj.message === 'string'
        ? errObj.message
        : typeof parsed.message === 'string'
          ? parsed.message
          : `KHQRPay request failed with status ${response.status}.`;
    const retryAfter = parseRetryAfterSeconds(response.headers.get('retry-after'));

    if (response.status === 429) {
      // Never sleep if Retry-After exceeds 60 seconds
      if (retryAfter !== null && retryAfter > KHQR_RETRY_SLEEP_CAP_SECONDS) {
        throw new KhqrApiError(errMessage, 429, errCode, retryAfter);
      }
      lastError = new KhqrApiError(errMessage, 429, errCode, retryAfter);
      if (attempt < maxRetries && retryAfter !== null) {
        await sleepFn(Math.max(100, retryAfter * 1000));
        continue;
      }
      throw lastError;
    }

    if (response.status === 500 || response.status === 502 || response.status === 503) {
      lastError = new KhqrApiError(errMessage, response.status, errCode, retryAfter);
      if (attempt < maxRetries) {
        await sleepFn(Math.min(2000, 400 * (attempt + 1)));
        continue;
      }
      throw lastError;
    }

    throw new KhqrApiError(errMessage, response.status, errCode, retryAfter);
  }

  throw lastError ?? new KhqrApiError('KHQRPay request failed.', 502, 'khqrpay_error');
}

export async function retrieveKhqrPayment(opts: {
  secretKey: string;
  paymentId: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<KhqrPaymentRecord> {
  const secretKey = opts.secretKey.trim();
  if (!secretKey) {
    throw new KhqrApiError('KHQRPAY_SECRET_KEY is not configured.', 503, 'khqrpay_not_configured');
  }
  const paymentId = opts.paymentId.trim();
  if (!paymentId) {
    throw new KhqrApiError('paymentId is required.', 400, 'invalid_payment_id');
  }
  const baseUrl = (opts.baseUrl ?? KHQRPAY_BASE_URL).replace(/\/+$/, '');
  const fetchFn = opts.fetchImpl ?? fetch;

  const response = await fetchFn(`${baseUrl}/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
  });

  const rawText = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    const candidate = JSON.parse(rawText);
    if (candidate && typeof candidate === 'object') {
      parsed = candidate as Record<string, unknown>;
    }
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const errObj =
      parsed.error && typeof parsed.error === 'object'
        ? (parsed.error as Record<string, unknown>)
        : {};
    throw new KhqrApiError(
      typeof errObj.message === 'string'
        ? errObj.message
        : `Failed to retrieve KHQRPay payment (${response.status}).`,
      response.status,
      typeof errObj.code === 'string' ? errObj.code : 'khqrpay_error'
    );
  }

  return parsed.payment && typeof parsed.payment === 'object'
    ? (parsed.payment as KhqrPaymentRecord)
    : (parsed as KhqrPaymentRecord);
}

/**
 * Parses `X-KHQRPay-Signature` header (`t=<unix>,v1=<hex>`), verifies timestamp freshness
 * (rejecting timestamps >5 min in past or future), and compares HMAC-SHA256(`<t>.<rawBody>`, secret)
 * in constant time using the full UTF-8 signing secret (including `whsec_`).
 */
export function verifyKhqrWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined | null,
  signingSecret: string | undefined | null,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): SignatureVerificationResult {
  // Refuse ALL events if signing secret is unset or empty
  if (typeof signingSecret !== 'string' || signingSecret.length === 0) {
    return {
      valid: false,
      status: 500,
      timestamp: null,
      error: 'Webhook signing secret is not configured.',
    };
  }

  if (typeof signatureHeader !== 'string' || !signatureHeader.trim()) {
    return {
      valid: false,
      status: 400,
      timestamp: null,
      error: 'Missing X-KHQRPay-Signature header.',
    };
  }

  const rawParts = signatureHeader
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  let timestampRaw: string | null = null;
  const v1Signatures: string[] = [];

  for (const part of rawParts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      return {
        valid: false,
        status: 400,
        timestamp: null,
        error: 'Malformed X-KHQRPay-Signature header.',
      };
    }
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 't') {
      if (timestampRaw !== null || !/^\d+$/.test(val)) {
        return {
          valid: false,
          status: 400,
          timestamp: null,
          error: 'Malformed timestamp in X-KHQRPay-Signature header.',
        };
      }
      timestampRaw = val;
    } else if (key === 'v1') {
      if (!/^[a-fA-F0-9]{64}$/.test(val)) {
        return {
          valid: false,
          status: 400,
          timestamp: null,
          error: 'Malformed v1 signature in X-KHQRPay-Signature header.',
        };
      }
      v1Signatures.push(val.toLowerCase());
    }
  }

  if (timestampRaw === null || v1Signatures.length === 0) {
    return {
      valid: false,
      status: 400,
      timestamp: null,
      error: 'Incomplete X-KHQRPay-Signature header.',
    };
  }

  const timestamp = Number(timestampRaw);
  if (!Number.isSafeInteger(timestamp)) {
    return {
      valid: false,
      status: 400,
      timestamp: null,
      error: 'Invalid timestamp in X-KHQRPay-Signature header.',
    };
  }

  if (Math.abs(nowSeconds - timestamp) > KHQR_SIGNATURE_MAX_SKEW_SECONDS) {
    return {
      valid: false,
      status: 400,
      timestamp,
      error: 'Webhook signature timestamp is outside the allowed 5-minute window.',
    };
  }

  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const signedPayload = Buffer.concat([Buffer.from(`${timestampRaw}.`, 'utf8'), bodyBuf]);
  const expectedDigest = crypto
    .createHmac('sha256', Buffer.from(signingSecret, 'utf8'))
    .update(signedPayload)
    .digest();

  const matched = v1Signatures.some((sigHex) => {
    const providedDigest = Buffer.from(sigHex, 'hex');
    if (providedDigest.length !== expectedDigest.length) return false;
    return crypto.timingSafeEqual(expectedDigest, providedDigest);
  });

  if (!matched) {
    return {
      valid: false,
      status: 400,
      timestamp,
      error: 'Invalid webhook signature.',
    };
  }

  return { valid: true, status: 200, timestamp };
}

export function signKhqrWebhookPayload(
  rawBody: Buffer | string,
  signingSecret: string,
  timestampSeconds: number
): string {
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  const signedPayload = Buffer.concat([
    Buffer.from(`${timestampSeconds}.`, 'utf8'),
    bodyBuf,
  ]);
  const v1 = crypto
    .createHmac('sha256', Buffer.from(signingSecret, 'utf8'))
    .update(signedPayload)
    .digest('hex');
  return `t=${timestampSeconds},v1=${v1}`;
}
