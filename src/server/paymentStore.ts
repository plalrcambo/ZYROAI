import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  amountsMatch,
  computeExtendedProExpiry,
  getPlanById,
  isAdminEmail,
  normalizeEmail,
  type PlanId,
} from '../utils/plans.ts';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'expired'
  | 'cancelled'
  | 'refunded'
  | 'held'
  | 'manual_review';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  isAdmin: boolean;
  proExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  isAdmin: boolean;
  isPro: boolean;
  proExpiresAt: string | null;
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoredDevice {
  deviceHash: string;
  userIds: string[];
  updatedAt: string;
}

export interface StoredOrder {
  id: string; // Also used as KHQRPay reference_id
  userId: string;
  planId: PlanId;
  expectedAmount: number;
  expectedCurrency: 'USD';
  durationDays: number;
  status: OrderStatus;
  fulfilledAt: string | null;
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
  scannedAt?: string | null;
  latePayment: boolean;
  manualReviewReason: string | null;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookEventRecord {
  eventId: string;
  eventType: string;
  paymentId: string | null;
  referenceId: string | null;
  livemode: boolean;
  test: boolean;
  receivedAt: string;
  outcome:
    | 'fulfilled'
    | 'already_processed'
    | 'expired_recorded'
    | 'expired_ignored_paid'
    | 'manual_review'
    | 'ignored_event_type'
    | 'late_fulfilled';
  note?: string;
}

export interface PaymentEventCommitInput {
  eventId: string;
  eventType: string;
  paymentId: string | null;
  referenceId: string | null;
  livemode: boolean;
  test: boolean;
  paymentStatus: string | null;
  amount: number | string | null;
  currency: string | null;
  requestedAmount: number | string | null;
  requestedCurrency: string | null;
  late: boolean;
  receivedAt: string;
}

export interface PaymentEventCommitResult {
  duplicate: boolean;
  outcome: WebhookEventRecord['outcome'];
  order?: StoredOrder;
  reviewReason?: string;
}

interface StoreSnapshot {
  users: Record<string, StoredUser>;
  sessions: Record<string, StoredSession>;
  savedDevices?: Record<string, StoredDevice>;
  orders: Record<string, StoredOrder>;
  processedEvents: Record<string, WebhookEventRecord>;
}

export interface PaymentStore {
  createUser(email: string, password: string): Promise<StoredUser>;
  upsertVerifiedGoogleUser(email: string, googleUid: string): Promise<StoredUser>;
  verifyUserCredentials(email: string, password: string): Promise<StoredUser | null>;
  getUserById(userId: string): Promise<StoredUser | null>;
  getUserByEmail(email: string): Promise<StoredUser | null>;
  createSession(userId: string, ttlDays?: number): Promise<{ token: string; session: StoredSession }>;
  getUserBySessionToken(token: string): Promise<StoredUser | null>;
  deleteSession(token: string): Promise<void>;
  linkUserToDevice(deviceToken: string, userId: string): Promise<void>;
  unlinkUserFromDevice(deviceToken: string, userId: string): Promise<void>;
  getDeviceUsers(deviceToken: string): Promise<StoredUser[]>;
  isUserLinkedToDevice(deviceToken: string, userId: string): Promise<boolean>;

  createOrder(input: {
    id: string;
    userId: string;
    planId: PlanId;
    expectedAmount: number;
    expectedCurrency: 'USD';
    durationDays: number;
    idempotencyKey: string;
  }): Promise<StoredOrder>;
  attachPaymentToOrder(
    orderId: string,
    patch: {
      paymentId: string;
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
  ): Promise<StoredOrder>;
  getOrderById(orderId: string): Promise<StoredOrder | null>;
  getOrderByPaymentId(paymentId: string): Promise<StoredOrder | null>;
  setOrderStatus(orderId: string, status: OrderStatus, reason?: string | null): Promise<StoredOrder | null>;
  markOrderScanned(orderId: string, scannedAt?: string): Promise<StoredOrder | null>;
  listManualReviewEvents(): Promise<WebhookEventRecord[]>;
  getProcessedEvent(eventId: string): Promise<WebhookEventRecord | null>;
  commitWebhookEventAtomic(input: PaymentEventCommitInput): Promise<PaymentEventCommitResult>;
}

const SCRYPT_KEY_LEN = 64;
const SESSION_BYTES = 32;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN);
    const stored = Buffer.from(keyHex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function toPublicUser(user: StoredUser, nowMs: number = Date.now()): PublicUser {
  const expiryMs = user.proExpiresAt ? Date.parse(user.proExpiresAt) : NaN;
  const isPro = user.isAdmin || (Number.isFinite(expiryMs) && expiryMs > nowMs);
  return {
    id: user.id,
    email: user.email,
    isAdmin: user.isAdmin,
    isPro,
    proExpiresAt: user.proExpiresAt,
  };
}

function emptySnapshot(): StoreSnapshot {
  return {
    users: {},
    sessions: {},
    savedDevices: {},
    orders: {},
    processedEvents: {},
  };
}

function matchesExpectedOrderTotal(
  order: StoredOrder,
  input: PaymentEventCommitInput
): { ok: boolean; reason?: string } {
  // When KHQRPay converted the link currency, compare order total against requested_amount / requested_currency;
  // otherwise compare against amount / currency.
  const hasConversion =
    input.requestedAmount !== null &&
    input.requestedAmount !== undefined &&
    input.requestedCurrency !== null &&
    input.requestedCurrency !== undefined;

  const actualAmount = hasConversion ? input.requestedAmount : input.amount;
  const actualCurrency = String(
    hasConversion ? input.requestedCurrency : input.currency ?? ''
  ).toUpperCase();

  if (actualCurrency !== order.expectedCurrency) {
    return {
      ok: false,
      reason: `Currency mismatch: expected ${order.expectedCurrency}, received ${actualCurrency || 'missing'}.`,
    };
  }
  if (!amountsMatch(order.expectedAmount, actualAmount)) {
    return {
      ok: false,
      reason: `Amount mismatch: expected ${order.expectedAmount}, received ${String(actualAmount)}.`,
    };
  }
  return { ok: true };
}

export class FilePaymentStore implements PaymentStore {
  private readonly filePath: string | null;
  private snapshot: StoreSnapshot;
  private lockChain: Promise<void> = Promise.resolve();

  constructor(filePath: string | null = null) {
    this.filePath = filePath;
    this.snapshot = this.loadFromDisk();
  }

  private loadFromDisk(): StoreSnapshot {
    if (!this.filePath) return emptySnapshot();
    try {
      if (!fs.existsSync(this.filePath)) return emptySnapshot();
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSnapshot>;
      return {
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        savedDevices:
          parsed.savedDevices && typeof parsed.savedDevices === 'object'
            ? parsed.savedDevices
            : {},
        orders: parsed.orders && typeof parsed.orders === 'object' ? parsed.orders : {},
        processedEvents:
          parsed.processedEvents && typeof parsed.processedEvents === 'object'
            ? parsed.processedEvents
            : {},
      };
    } catch {
      return emptySnapshot();
    }
  }

  private persistAtomic(next: StoreSnapshot): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
  }

  private async withLock<T>(fn: () => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.lockChain;
    this.lockChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async createUser(email: string, password: string): Promise<StoredUser> {
    return this.withLock(() => {
      const normalized = normalizeEmail(email);
      const existing = Object.values(this.snapshot.users).find((u) => u.email === normalized);
      if (existing) {
        const err = new Error('An account with this email already exists.') as Error & {
          code?: string;
        };
        err.code = 'email_exists';
        throw err;
      }
      const now = new Date().toISOString();
      const user: StoredUser = {
        id: `usr_${crypto.randomBytes(12).toString('hex')}`,
        email: normalized,
        passwordHash: hashPassword(password),
        isAdmin: isAdminEmail(normalized),
        proExpiresAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.snapshot.users[user.id] = user;
      this.persistAtomic(this.snapshot);
      return { ...user };
    });
  }

  async upsertVerifiedGoogleUser(email: string, googleUid: string): Promise<StoredUser> {
    return this.withLock(() => {
      const normalized = normalizeEmail(email);
      const now = new Date().toISOString();
      const existing = Object.values(this.snapshot.users).find((u) => u.email === normalized);
      if (existing) {
        const shouldBeAdmin = existing.isAdmin || isAdminEmail(normalized);
        if (existing.isAdmin !== shouldBeAdmin || !existing.updatedAt) {
          existing.isAdmin = shouldBeAdmin;
          existing.updatedAt = now;
          this.persistAtomic(this.snapshot);
        }
        return { ...existing };
      }

      const safeUid = String(googleUid ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
      const candidateId = safeUid && !this.snapshot.users[safeUid]
        ? safeUid
        : `usr_${crypto.randomBytes(12).toString('hex')}`;

      const user: StoredUser = {
        id: candidateId,
        email: normalized,
        passwordHash: 'google-oauth-only',
        isAdmin: isAdminEmail(normalized),
        proExpiresAt: null,
        createdAt: now,
        updatedAt: now,
      };
      this.snapshot.users[user.id] = user;
      this.persistAtomic(this.snapshot);
      return { ...user };
    });
  }

  async verifyUserCredentials(email: string, password: string): Promise<StoredUser | null> {
    return this.withLock(() => {
      const normalized = normalizeEmail(email);
      const user = Object.values(this.snapshot.users).find((u) => u.email === normalized);
      if (!user) return null;
      if (!verifyPassword(password, user.passwordHash)) return null;
      return { ...user };
    });
  }

  async getUserById(userId: string): Promise<StoredUser | null> {
    const user = this.snapshot.users[userId];
    return user ? { ...user } : null;
  }

  async getUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = normalizeEmail(email);
    const user = Object.values(this.snapshot.users).find((u) => u.email === normalized);
    return user ? { ...user } : null;
  }

  async createSession(
    userId: string,
    ttlDays: number = 30
  ): Promise<{ token: string; session: StoredSession }> {
    return this.withLock(() => {
      const token = crypto.randomBytes(SESSION_BYTES).toString('base64url');
      const tokenHash = hashSessionToken(token);
      const nowMs = Date.now();
      const session: StoredSession = {
        tokenHash,
        userId,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + ttlDays * 24 * 60 * 60 * 1000).toISOString(),
      };
      this.snapshot.sessions[tokenHash] = session;
      this.persistAtomic(this.snapshot);
      return { token, session };
    });
  }

  async getUserBySessionToken(token: string): Promise<StoredUser | null> {
    if (!token) return null;
    const tokenHash = hashSessionToken(token);
    const session = this.snapshot.sessions[tokenHash];
    if (!session) return null;
    if (Date.parse(session.expiresAt) <= Date.now()) {
      delete this.snapshot.sessions[tokenHash];
      this.persistAtomic(this.snapshot);
      return null;
    }
    const user = this.snapshot.users[session.userId];
    return user ? { ...user } : null;
  }

  async deleteSession(token: string): Promise<void> {
    return this.withLock(() => {
      if (!token) return;
      const tokenHash = hashSessionToken(token);
      if (this.snapshot.sessions[tokenHash]) {
        delete this.snapshot.sessions[tokenHash];
        this.persistAtomic(this.snapshot);
      }
    });
  }

  async linkUserToDevice(deviceToken: string, userId: string): Promise<void> {
    return this.withLock(() => {
      if (!deviceToken || !userId || !this.snapshot.users[userId]) return;
      const deviceHash = hashSessionToken(deviceToken);
      if (!this.snapshot.savedDevices) {
        this.snapshot.savedDevices = {};
      }
      const existing = this.snapshot.savedDevices[deviceHash];
      const nextIds = [
        userId,
        ...(existing?.userIds ?? []).filter((id) => id !== userId && Boolean(this.snapshot.users[id])),
      ].slice(0, 8);
      this.snapshot.savedDevices[deviceHash] = {
        deviceHash,
        userIds: nextIds,
        updatedAt: new Date().toISOString(),
      };
      this.persistAtomic(this.snapshot);
    });
  }

  async unlinkUserFromDevice(deviceToken: string, userId: string): Promise<void> {
    return this.withLock(() => {
      if (!deviceToken || !userId || !this.snapshot.savedDevices) return;
      const deviceHash = hashSessionToken(deviceToken);
      const existing = this.snapshot.savedDevices[deviceHash];
      if (!existing) return;
      const nextIds = existing.userIds.filter((id) => id !== userId);
      if (nextIds.length === 0) {
        delete this.snapshot.savedDevices[deviceHash];
      } else {
        existing.userIds = nextIds;
        existing.updatedAt = new Date().toISOString();
      }
      this.persistAtomic(this.snapshot);
    });
  }

  async getDeviceUsers(deviceToken: string): Promise<StoredUser[]> {
    if (!deviceToken || !this.snapshot.savedDevices) return [];
    const deviceHash = hashSessionToken(deviceToken);
    const existing = this.snapshot.savedDevices[deviceHash];
    if (!existing) return [];
    return existing.userIds
      .map((id) => this.snapshot.users[id])
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => ({ ...u }));
  }

  async isUserLinkedToDevice(deviceToken: string, userId: string): Promise<boolean> {
    if (!deviceToken || !userId || !this.snapshot.savedDevices) return false;
    const deviceHash = hashSessionToken(deviceToken);
    const existing = this.snapshot.savedDevices[deviceHash];
    if (!existing) return false;
    return existing.userIds.includes(userId) && Boolean(this.snapshot.users[userId]);
  }

  async createOrder(input: {
    id: string;
    userId: string;
    planId: PlanId;
    expectedAmount: number;
    expectedCurrency: 'USD';
    durationDays: number;
    idempotencyKey: string;
  }): Promise<StoredOrder> {
    return this.withLock(() => {
      const now = new Date().toISOString();
      const order: StoredOrder = {
        id: input.id,
        userId: input.userId,
        planId: input.planId,
        expectedAmount: input.expectedAmount,
        expectedCurrency: input.expectedCurrency,
        durationDays: input.durationDays,
        status: 'pending',
        fulfilledAt: null,
        paymentId: null,
        checkoutUrl: null,
        qrString: null,
        qrCardSvgUrl: null,
        conversionRate: null,
        requestedAmount: null,
        requestedCurrency: null,
        displayAmount: null,
        displayCurrency: null,
        expiresAt: null,
        latePayment: false,
        manualReviewReason: null,
        idempotencyKey: input.idempotencyKey,
        createdAt: now,
        updatedAt: now,
      };
      this.snapshot.orders[order.id] = order;
      this.persistAtomic(this.snapshot);
      return { ...order };
    });
  }

  async attachPaymentToOrder(
    orderId: string,
    patch: {
      paymentId: string;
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
  ): Promise<StoredOrder> {
    return this.withLock(() => {
      const order = this.snapshot.orders[orderId];
      if (!order) throw new Error(`Order ${orderId} not found.`);
      order.paymentId = patch.paymentId;
      order.checkoutUrl = patch.checkoutUrl;
      order.qrString = patch.qrString;
      order.qrCardSvgUrl = patch.qrCardSvgUrl;
      order.conversionRate = patch.conversionRate;
      order.requestedAmount = patch.requestedAmount;
      order.requestedCurrency = patch.requestedCurrency;
      order.displayAmount = patch.displayAmount;
      order.displayCurrency = patch.displayCurrency;
      order.expiresAt = patch.expiresAt;
      order.updatedAt = new Date().toISOString();
      this.persistAtomic(this.snapshot);
      return { ...order };
    });
  }

  async getOrderById(orderId: string): Promise<StoredOrder | null> {
    const order = this.snapshot.orders[orderId];
    return order ? { ...order } : null;
  }

  async getOrderByPaymentId(paymentId: string): Promise<StoredOrder | null> {
    const order = Object.values(this.snapshot.orders).find((o) => o.paymentId === paymentId);
    return order ? { ...order } : null;
  }

  async setOrderStatus(
    orderId: string,
    status: OrderStatus,
    reason: string | null = null
  ): Promise<StoredOrder | null> {
    return this.withLock(() => {
      const order = this.snapshot.orders[orderId];
      if (!order) return null;
      order.status = status;
      if (reason !== null) order.manualReviewReason = reason;
      order.updatedAt = new Date().toISOString();
      this.persistAtomic(this.snapshot);
      return { ...order };
    });
  }

  async markOrderScanned(orderId: string, scannedAt?: string): Promise<StoredOrder | null> {
    return this.withLock(() => {
      const order = this.snapshot.orders[orderId];
      if (!order) return null;
      if (order.status !== 'pending' || order.scannedAt) return { ...order };
      const now = scannedAt ?? new Date().toISOString();
      order.scannedAt = now;
      order.updatedAt = now;
      this.persistAtomic(this.snapshot);
      return { ...order };
    });
  }

  async listManualReviewEvents(): Promise<WebhookEventRecord[]> {
    return Object.values(this.snapshot.processedEvents).filter(
      (ev) => ev.outcome === 'manual_review'
    );
  }

  async getProcessedEvent(eventId: string): Promise<WebhookEventRecord | null> {
    const ev = this.snapshot.processedEvents[eventId];
    return ev ? { ...ev } : null;
  }

  /**
   * Atomically commits the unique webhook event id AND payment/order/subscription updates
   * together before the webhook returns 2xx. Never mutates state partially on failure.
   */
  async commitWebhookEventAtomic(
    input: PaymentEventCommitInput
  ): Promise<PaymentEventCommitResult> {
    return this.withLock(() => {
      // Deduplicate strictly on event id (NOT payment id)
      if (this.snapshot.processedEvents[input.eventId]) {
        return { duplicate: true, outcome: 'already_processed' };
      }

      // Stage changes on a deep clone so storage failures never leave partial in-memory mutations
      const staged: StoreSnapshot = JSON.parse(JSON.stringify(this.snapshot)) as StoreSnapshot;
      const now = new Date().toISOString();

      const findOrder = (): StoredOrder | undefined => {
        if (input.referenceId && staged.orders[input.referenceId]) {
          return staged.orders[input.referenceId];
        }
        if (input.paymentId) {
          return Object.values(staged.orders).find((o) => o.paymentId === input.paymentId);
        }
        return undefined;
      };

      let outcome: WebhookEventRecord['outcome'] = 'ignored_event_type';
      let note: string | undefined;
      let order: StoredOrder | undefined;

      if (input.eventType === 'payment.completed') {
        order = findOrder();
        if (!order) {
          outcome = 'manual_review';
          note = 'Order not found for payment.completed event.';
        } else if (input.paymentStatus !== 'paid') {
          outcome = 'manual_review';
          note = `Expected payment status "paid", received "${input.paymentStatus ?? 'missing'}".`;
          order.manualReviewReason = note;
          order.updatedAt = now;
        } else if (order.status === 'paid' || order.fulfilledAt !== null) {
          // Second payment or replay with a new event id on an already-fulfilled order
          outcome = 'manual_review';
          note =
            order.paymentId && input.paymentId && order.paymentId !== input.paymentId
              ? `Second payment received (${input.paymentId}) for already-paid order ${order.id}.`
              : `Order ${order.id} is already fulfilled; flagged for manual review.`;
          order.manualReviewReason = note;
          order.updatedAt = now;
        } else if (
          order.status === 'cancelled' ||
          order.status === 'refunded' ||
          order.status === 'held'
        ) {
          outcome = 'manual_review';
          note = `Order ${order.id} is in status "${order.status}"; payment ${input.paymentId ?? 'unknown'} flagged for manual review.`;
          order.manualReviewReason = note;
          order.updatedAt = now;
        } else if (order.paymentId && input.paymentId && order.paymentId !== input.paymentId) {
          outcome = 'manual_review';
          note = `Payment ID mismatch: expected ${order.paymentId}, received ${input.paymentId}.`;
          order.manualReviewReason = note;
          order.updatedAt = now;
        } else {
          const totalCheck = matchesExpectedOrderTotal(order, input);
          if (!totalCheck.ok) {
            outcome = 'manual_review';
            note = totalCheck.reason;
            order.manualReviewReason = note ?? 'Order total mismatch.';
            order.updatedAt = now;
          } else {
            // Eligible to fulfil (including late payment.completed after payment.expired)
            const wasExpired = order.status === 'expired' || input.late;
            order.status = 'paid';
            order.fulfilledAt = now;
            if (!order.paymentId && input.paymentId) {
              order.paymentId = input.paymentId;
            }
            order.latePayment = wasExpired;
            order.manualReviewReason = null;
            order.updatedAt = now;

            const user = staged.users[order.userId];
            if (user) {
              const plan = getPlanById(order.planId);
              const days = plan?.durationDays ?? order.durationDays;
              user.proExpiresAt = computeExtendedProExpiry(user.proExpiresAt, days);
              user.updatedAt = now;
            }

            outcome = wasExpired ? 'late_fulfilled' : 'fulfilled';
            note = wasExpired
              ? 'Late payment.completed matched order and activated Pro subscription.'
              : 'Payment verified and Pro subscription activated.';
          }
        }
      } else if (input.eventType === 'payment.expired') {
        order = findOrder();
        if (!order) {
          outcome = 'manual_review';
          note = 'Order not found for payment.expired event.';
        } else if (order.status === 'paid' || order.fulfilledAt !== null) {
          // NEVER let payment.expired undo an already-paid order
          outcome = 'expired_ignored_paid';
          note = 'Ignored payment.expired because order is already paid.';
        } else if (order.status === 'pending') {
          order.status = 'expired';
          order.updatedAt = now;
          outcome = 'expired_recorded';
        } else {
          outcome = 'expired_recorded';
        }
      } else if (input.eventType === 'payment.scanned') {
        // Record scan signal for UI feedback ONLY — NEVER fulfil or activate Pro on scan
        order = findOrder();
        if (order && order.status === 'pending' && !order.scannedAt) {
          order.scannedAt = now;
          order.updatedAt = now;
        }
        outcome = 'ignored_event_type';
      } else {
        // Any other non-completion event NEVER fulfils an order
        outcome = 'ignored_event_type';
      }

      staged.processedEvents[input.eventId] = {
        eventId: input.eventId,
        eventType: input.eventType,
        paymentId: input.paymentId,
        referenceId: input.referenceId,
        livemode: input.livemode,
        test: input.test,
        receivedAt: input.receivedAt,
        outcome,
        note,
      };

      // Atomic write first — if disk write throws, in-memory snapshot stays untouched
      this.persistAtomic(staged);
      this.snapshot = staged;

      return {
        duplicate: false,
        outcome,
        order: order ? { ...order } : undefined,
        reviewReason: outcome === 'manual_review' ? note : undefined,
      };
    });
  }
}

export function createDefaultPaymentStore(): FilePaymentStore {
  const configured = (process.env.PAYMENT_STORE_PATH ?? '').trim();
  const storePath = configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), 'data', 'billing-store.json');
  return new FilePaymentStore(storePath);
}
