import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'http';
import {
  createKhqrPayment,
  KhqrApiError,
  signKhqrWebhookPayload,
  verifyKhqrWebhookSignature,
} from './khqrpay.ts';
import { FilePaymentStore, type PaymentStore } from './paymentStore.ts';
import { canSafelyCancelExpiredPayment, createKhqrWebhookHandler } from './khqrWebhook.ts';

const SECRET = 'whsec_test_signing_secret_123456';
const NOW_SEC = 1_760_000_000;

async function withWebhookServer(opts: {
  store: PaymentStore;
  signingSecret?: string | undefined;
  expectedLivemode?: boolean;
  nowSeconds?: number;
}) {
  const app = express();
  app.post(
    '/api/webhooks/khqrpay',
    express.raw({ type: 'application/json', limit: '32kb' }),
    createKhqrWebhookHandler({
      store: opts.store,
      getSigningSecret: () => opts.signingSecret,
      getExpectedLivemode: () => opts.expectedLivemode ?? true,
      getNowSeconds: () => opts.nowSeconds ?? NOW_SEC,
    })
  );
  app.use(express.json());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}/api/webhooks/khqrpay`;

  return {
    url,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function seedOrder(store: FilePaymentStore, opts?: { amount?: number; paymentId?: string }) {
  const user = await store.createUser('buyer@example.com', 'StrongPass123!');
  const order = await store.createOrder({
    id: 'ord_test_1',
    userId: user.id,
    planId: 'pro_1m',
    expectedAmount: opts?.amount ?? 6,
    expectedCurrency: 'USD',
    durationDays: 30,
    idempotencyKey: 'ord_test_1-attempt-1',
  });
  await store.attachPaymentToOrder(order.id, {
    paymentId: opts?.paymentId ?? 'pay_123',
    checkoutUrl: 'https://khqrpay.dev/checkout/pay_123',
    qrString: '000201010212',
    qrCardSvgUrl: 'https://khqrpay.dev/api/render/khqr/000201010212.svg',
    conversionRate: null,
    requestedAmount: null,
    requestedCurrency: null,
    displayAmount: 6,
    displayCurrency: 'USD',
    expiresAt: new Date((NOW_SEC + 900) * 1000).toISOString(),
  });
  return { user, order };
}

function makeEventPayload(overrides?: Record<string, unknown>, paymentOverrides?: Record<string, unknown>) {
  return {
    id: 'evt_1',
    type: 'payment.completed',
    created: NOW_SEC,
    livemode: true,
    test: false,
    data: {
      payment: {
        id: 'pay_123',
        reference_id: 'ord_test_1',
        status: 'paid',
        amount: 6,
        currency: 'USD',
        late: false,
        ...paymentOverrides,
      },
    },
    ...overrides,
  };
}

async function postWebhook(
  url: string,
  rawBody: string,
  sigHeader?: string | null
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (sigHeader !== undefined && sigHeader !== null) {
    headers['X-KHQRPay-Signature'] = sigHeader;
  }
  const res = await fetch(url, { method: 'POST', headers, body: rawBody });
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

// 1. Valid signature fulfils order and activates Pro
test('1. valid signature fulfils payment.completed order once', async () => {
  const store = new FilePaymentStore(null);
  const { user } = await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET, expectedLivemode: true });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 200);
    assert.equal(res.body.outcome, 'fulfilled');

    const updatedOrder = await store.getOrderById('ord_test_1');
    assert.equal(updatedOrder?.status, 'paid');
    assert.ok(updatedOrder?.fulfilledAt);

    const updatedUser = await store.getUserById(user.id);
    assert.ok(updatedUser?.proExpiresAt);
  } finally {
    await srv.close();
  }
});

// 2. Tampered body rejected
test('2. tampered body is rejected with 400', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const tampered = raw.replace('"amount":6', '"amount":1');
    const res = await postWebhook(srv.url, tampered, sig);
    assert.equal(res.status, 400);
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'pending');
  } finally {
    await srv.close();
  }
});

// 3. Missing signature header rejected
test('3. missing signature header is rejected with 400', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const res = await postWebhook(srv.url, raw, null);
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
  }
});

// 4. Malformed signature header rejected
test('4. malformed signature header is rejected with 400', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const res = await postWebhook(srv.url, raw, 'garbage-header-value');
    assert.equal(res.status, 400);
    const res2 = await postWebhook(srv.url, raw, `t=${NOW_SEC},v1=nothex`);
    assert.equal(res2.status, 400);
  } finally {
    await srv.close();
  }
});

// 5. Unset or empty signing secret refuses ALL events
test('5. unset or empty signing secret refuses all events', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srvUnset = await withWebhookServer({ store, signingSecret: undefined });
  const srvEmpty = await withWebhookServer({ store, signingSecret: '' });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    assert.equal((await postWebhook(srvUnset.url, raw, sig)).status, 500);
    assert.equal((await postWebhook(srvEmpty.url, raw, sig)).status, 500);
    assert.equal(verifyKhqrWebhookSignature(raw, sig, '', NOW_SEC).valid, false);
  } finally {
    await srvUnset.close();
    await srvEmpty.close();
  }
});

// 6. Old timestamp (>5 min past) rejected (even if body.created is fresh!)
test('6. old header timestamp (>5m past) is rejected even when body.created is fresh', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload({ created: NOW_SEC }));
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC - 301);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
  }
});

// 7. Future timestamp (>5 min ahead) rejected
test('7. future header timestamp (>5m ahead) is rejected', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC + 301);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 400);
  } finally {
    await srv.close();
  }
});

// 8. Duplicate event deduplicated on event id (not payment id)
test('8. duplicate event id returns 200 without double-fulfilling', async () => {
  const store = new FilePaymentStore(null);
  const { user } = await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload({ id: 'evt_dup_1' }));
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const first = await postWebhook(srv.url, raw, sig);
    assert.equal(first.status, 200);
    assert.equal(first.body.duplicate, false);
    const firstExpiry = (await store.getUserById(user.id))?.proExpiresAt;

    const second = await postWebhook(srv.url, raw, sig);
    assert.equal(second.status, 200);
    assert.equal(second.body.duplicate, true);
    assert.equal((await store.getUserById(user.id))?.proExpiresAt, firstExpiry);
  } finally {
    await srv.close();
  }
});

// 9. Storage failure returns 5xx so KHQRPay retries
test('9. storage failure returns 500 without false 2xx acknowledgement', async () => {
  const store = new FilePaymentStore(null);
  store.commitWebhookEventAtomic = async () => {
    throw new Error('Disk full');
  };
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(makeEventPayload());
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 500);
  } finally {
    await srv.close();
  }
});

// 10. Wrong mode (staging event on prod server) returns 2xx and fulfils nothing
test('10. wrong livemode returns 200 and fulfils nothing', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET, expectedLivemode: true });
  try {
    const raw = JSON.stringify(makeEventPayload({ livemode: false }));
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 200);
    assert.equal(res.body.ignored, true);
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'pending');
  } finally {
    await srv.close();
  }
});

// 11. Test event (test: true) returns 2xx and fulfils nothing
test('11. test=true event returns 200 and fulfils nothing', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET, expectedLivemode: true });
  try {
    const raw = JSON.stringify(makeEventPayload({ test: true }));
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);
    const res = await postWebhook(srv.url, raw, sig);
    assert.equal(res.status, 200);
    assert.equal(res.body.ignored, true);
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'pending');
  } finally {
    await srv.close();
  }
});

// 12. Mismatched amount or payment id flagged for manual review (does not fulfil)
test('12. mismatched amount or payment id flags manual review and does not fulfil', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store, { amount: 6, paymentId: 'pay_expected' });
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    // Mismatched amount
    const rawAmt = JSON.stringify(
      makeEventPayload({ id: 'evt_bad_amt' }, { id: 'pay_expected', amount: 4 })
    );
    const resAmt = await postWebhook(srv.url, rawAmt, signKhqrWebhookPayload(rawAmt, SECRET, NOW_SEC));
    assert.equal(resAmt.status, 200);
    assert.equal(resAmt.body.outcome, 'manual_review');
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'pending');

    // Mismatched payment id
    const rawId = JSON.stringify(
      makeEventPayload({ id: 'evt_bad_pid' }, { id: 'pay_wrong', amount: 6 })
    );
    const resId = await postWebhook(srv.url, rawId, signKhqrWebhookPayload(rawId, SECRET, NOW_SEC));
    assert.equal(resId.status, 200);
    assert.equal(resId.body.outcome, 'manual_review');
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'pending');

    // Converted currency matches requested_amount / requested_currency
    const rawConv = JSON.stringify(
      makeEventPayload(
        { id: 'evt_conv_ok' },
        { id: 'pay_expected', amount: 24600, currency: 'KHR', requested_amount: 6, requested_currency: 'USD' }
      )
    );
    const resConv = await postWebhook(srv.url, rawConv, signKhqrWebhookPayload(rawConv, SECRET, NOW_SEC));
    assert.equal(resConv.status, 200);
    assert.equal(resConv.body.outcome, 'fulfilled');
  } finally {
    await srv.close();
  }
});

// 13. Second payment on an already-paid order flagged for manual review
test('13. second payment on already-paid order flags manual review without double-extending', async () => {
  const store = new FilePaymentStore(null);
  const { user } = await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const firstRaw = JSON.stringify(makeEventPayload({ id: 'evt_pay_1' }, { id: 'pay_123' }));
    await postWebhook(srv.url, firstRaw, signKhqrWebhookPayload(firstRaw, SECRET, NOW_SEC));
    const expiryAfterFirst = (await store.getUserById(user.id))?.proExpiresAt;

    const secondRaw = JSON.stringify(makeEventPayload({ id: 'evt_pay_2' }, { id: 'pay_second_999' }));
    const res2 = await postWebhook(srv.url, secondRaw, signKhqrWebhookPayload(secondRaw, SECRET, NOW_SEC));
    assert.equal(res2.status, 200);
    assert.equal(res2.body.outcome, 'manual_review');
    assert.equal((await store.getUserById(user.id))?.proExpiresAt, expiryAfterFirst);
  } finally {
    await srv.close();
  }
});

// 14. Cancelled or refunded order flagged for manual review
test('14. cancelled or refunded order flags manual review and does not fulfil', async () => {
  const storeCancelled = new FilePaymentStore(null);
  await seedOrder(storeCancelled);
  await storeCancelled.setOrderStatus('ord_test_1', 'cancelled');
  const srv1 = await withWebhookServer({ store: storeCancelled, signingSecret: SECRET });

  const storeRefunded = new FilePaymentStore(null);
  await seedOrder(storeRefunded);
  await storeRefunded.setOrderStatus('ord_test_1', 'refunded');
  const srv2 = await withWebhookServer({ store: storeRefunded, signingSecret: SECRET });

  try {
    const raw = JSON.stringify(makeEventPayload({ id: 'evt_cr_1' }));
    const sig = signKhqrWebhookPayload(raw, SECRET, NOW_SEC);

    const r1 = await postWebhook(srv1.url, raw, sig);
    assert.equal(r1.body.outcome, 'manual_review');
    assert.equal((await storeCancelled.getOrderById('ord_test_1'))?.status, 'cancelled');

    const r2 = await postWebhook(srv2.url, raw, sig);
    assert.equal(r2.body.outcome, 'manual_review');
    assert.equal((await storeRefunded.getOrderById('ord_test_1'))?.status, 'refunded');
  } finally {
    await srv1.close();
    await srv2.close();
  }
});

// 15. Late payment.completed after payment.expired still records & fulfils matching order
test('15. late payment.completed after payment.expired fulfils matching order', async () => {
  const store = new FilePaymentStore(null);
  const { user } = await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const expRaw = JSON.stringify(
      makeEventPayload({ id: 'evt_exp_1', type: 'payment.expired' }, { status: 'expired' })
    );
    const expRes = await postWebhook(srv.url, expRaw, signKhqrWebhookPayload(expRaw, SECRET, NOW_SEC));
    assert.equal(expRes.status, 200);
    assert.equal(expRes.body.outcome, 'expired_recorded');
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'expired');

    const lateRaw = JSON.stringify(
      makeEventPayload({ id: 'evt_late_1', type: 'payment.completed' }, { status: 'paid', late: true })
    );
    const lateRes = await postWebhook(srv.url, lateRaw, signKhqrWebhookPayload(lateRaw, SECRET, NOW_SEC));
    assert.equal(lateRes.status, 200);
    assert.equal(lateRes.body.outcome, 'late_fulfilled');

    const finalOrder = await store.getOrderById('ord_test_1');
    assert.equal(finalOrder?.status, 'paid');
    assert.equal(finalOrder?.latePayment, true);
    assert.ok((await store.getUserById(user.id))?.proExpiresAt);
  } finally {
    await srv.close();
  }
});

// 16. payment.expired after payment.completed leaves order paid
test('16. payment.expired after payment.completed leaves order paid', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const paidRaw = JSON.stringify(makeEventPayload({ id: 'evt_paid_first' }));
    await postWebhook(srv.url, paidRaw, signKhqrWebhookPayload(paidRaw, SECRET, NOW_SEC));
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'paid');

    const expRaw = JSON.stringify(
      makeEventPayload({ id: 'evt_exp_after', type: 'payment.expired' }, { status: 'expired' })
    );
    const expRes = await postWebhook(srv.url, expRaw, signKhqrWebhookPayload(expRaw, SECRET, NOW_SEC));
    assert.equal(expRes.status, 200);
    assert.equal(expRes.body.outcome, 'expired_ignored_paid');
    assert.equal((await store.getOrderById('ord_test_1'))?.status, 'paid');
  } finally {
    await srv.close();
  }
});

// Extra: payment.scanned never fulfils
test('extra: payment.scanned never fulfils an order', async () => {
  const store = new FilePaymentStore(null);
  await seedOrder(store);
  const srv = await withWebhookServer({ store, signingSecret: SECRET });
  try {
    const raw = JSON.stringify(
      makeEventPayload({ id: 'evt_scan_1', type: 'payment.scanned' }, { status: 'pending' })
    );
    const res = await postWebhook(srv.url, raw, signKhqrWebhookPayload(raw, SECRET, NOW_SEC));
    assert.equal(res.status, 200);
    assert.equal(res.body.outcome, 'ignored_event_type');
    const updated = await store.getOrderById('ord_test_1');
    assert.equal(updated?.status, 'pending');
    assert.ok(Boolean(updated?.scannedAt), 'expected scannedAt to be recorded on payment.scanned');
  } finally {
    await srv.close();
  }
});

// Extra: createKhqrPayment sends Authorization + Idempotency-Key + handles 200 replay + 429 > 60s
test('extra: createKhqrPayment handles 201, 200 replay, and refuses sleeping on Retry-After > 60s', async () => {
  let lastHeaders: Record<string, string> = {};
  const created = await createKhqrPayment({
    secretKey: 'kp_test_abc',
    idempotencyKey: 'ord_1-attempt-1',
    referenceId: 'ord_1',
    amount: 6,
    currency: 'USD',
    metadata: { user_id: 'usr_1', plan_id: 'pro_1m' },
    fetchImpl: (async (_url, init) => {
      lastHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(
        JSON.stringify({
          payment: {
            id: 'pay_new',
            amount: 24600,
            currency: 'KHR',
            requested_amount: 6,
            requested_currency: 'USD',
            conversion_rate: 4100,
            qr_string: '000201010212ABC',
            checkout_url: 'https://khqrpay.dev/checkout/pay_new',
            expires_at: '2026-12-30T07:00:00Z',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch,
  });
  assert.equal(created.replayed, false);
  assert.equal(created.payment.conversion_rate, 4100);
  assert.equal(lastHeaders.Authorization, 'Bearer kp_test_abc');
  assert.equal(lastHeaders['Idempotency-Key'], 'ord_1-attempt-1');
  assert.equal(
    created.qrCardSvgUrl,
    'https://khqrpay.dev/api/render/khqr/000201010212ABC.svg'
  );

  // 429 with Retry-After > 60 must throw immediately without sleeping
  let slept = false;
  await assert.rejects(
    () =>
      createKhqrPayment({
        secretKey: 'kp_test_abc',
        idempotencyKey: 'ord_2-attempt-1',
        referenceId: 'ord_2',
        amount: 6,
        currency: 'USD',
        sleepImpl: async () => {
          slept = true;
        },
        fetchImpl: (async () =>
          new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'Slow down' } }), {
            status: 429,
            headers: { 'Retry-After': '120' },
          })) as typeof fetch,
      }),
    (err: unknown) => err instanceof KhqrApiError && err.status === 429 && err.retryAfterSeconds === 120
  );
  assert.equal(slept, false);
});

// Extra: 70-minute grace & monitoring_gap check before irreversible cancel
test('extra: canSafelyCancelExpiredPayment enforces 70-min grace and monitoring_gap check', async () => {
  const expiresIso = new Date(NOW_SEC * 1000).toISOString();

  // Too early (< 70m)
  const tooEarly = await canSafelyCancelExpiredPayment({
    secretKey: 'kp_test_abc',
    paymentId: 'pay_1',
    expiresAtIso: expiresIso,
    nowMs: (NOW_SEC + 60 * 60) * 1000,
    fetchImpl: (async () => {
      throw new Error('Should not fetch yet');
    }) as typeof fetch,
  });
  assert.equal(tooEarly.allowed, false);

  // monitoring_gap=true blocks cancel
  const gapRes = await canSafelyCancelExpiredPayment({
    secretKey: 'kp_test_abc',
    paymentId: 'pay_1',
    expiresAtIso: expiresIso,
    nowMs: (NOW_SEC + 71 * 60) * 1000,
    fetchImpl: (async () =>
      new Response(JSON.stringify({ status: 'expired', monitoring_gap: true }), {
        status: 200,
      })) as typeof fetch,
  });
  assert.equal(gapRes.allowed, false);

  // Past 70m, still expired, no monitoring_gap => allowed
  const okRes = await canSafelyCancelExpiredPayment({
    secretKey: 'kp_test_abc',
    paymentId: 'pay_1',
    expiresAtIso: expiresIso,
    nowMs: (NOW_SEC + 71 * 60) * 1000,
    fetchImpl: (async () =>
      new Response(JSON.stringify({ status: 'expired', monitoring_gap: false }), {
        status: 200,
      })) as typeof fetch,
  });
  assert.equal(okRes.allowed, true);
});

test('extra: upsertVerifiedGoogleUser preserves existing user ID, proExpiresAt, and admin flag', async () => {
  const store = new FilePaymentStore(null);
  const first = await store.upsertVerifiedGoogleUser('Returning@Gmail.com', 'google_uid_1');
  assert.equal(first.id, 'google_uid_1');
  assert.equal(first.email, 'returning@gmail.com');
  assert.equal(first.isAdmin, false);

  // Fulfill a Pro order for that user
  const order = await store.createOrder({
    id: 'ord_google_1',
    userId: first.id,
    planId: 'pro_1m',
    expectedAmount: 6,
    expectedCurrency: 'USD',
    durationDays: 30,
    idempotencyKey: 'ord_google_1-a1',
  });
  await store.attachPaymentToOrder(order.id, {
    paymentId: 'pay_google_1',
    checkoutUrl: null,
    qrString: null,
    qrCardSvgUrl: null,
    conversionRate: null,
    requestedAmount: null,
    requestedCurrency: null,
    displayAmount: 6,
    displayCurrency: 'USD',
    expiresAt: null,
  });
  await store.commitWebhookEventAtomic({
    eventId: 'evt_google_1',
    eventType: 'payment.completed',
    paymentId: 'pay_google_1',
    referenceId: 'ord_google_1',
    livemode: true,
    test: false,
    paymentStatus: 'paid',
    amount: 6,
    currency: 'USD',
    requestedAmount: null,
    requestedCurrency: null,
    late: false,
    receivedAt: new Date().toISOString(),
  });

  const afterPaid = await store.getUserById(first.id);
  assert.ok(afterPaid?.proExpiresAt);

  // Returning Google sign-in with same email must keep id and proExpiresAt intact
  const second = await store.upsertVerifiedGoogleUser('returning@gmail.com', 'google_uid_2');
  assert.equal(second.id, first.id);
  assert.equal(second.proExpiresAt, afterPaid?.proExpiresAt);

  // Owner email receives admin Pro access automatically
  const owner = await store.upsertVerifiedGoogleUser('BONG93613@gmail.com', 'owner_uid_1');
  assert.equal(owner.isAdmin, true);
});
