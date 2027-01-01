import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_COPY, SIDEBAR_COPY, WELCOME_COPY } from './i18n';

test('WELCOME_COPY keeps en and km fully aligned with 6 features and 6 benefits each', () => {
  assert.equal(WELCOME_COPY.en.features.length, 6);
  assert.equal(WELCOME_COPY.km.features.length, 6);

  for (let i = 0; i < 6; i += 1) {
    assert.equal(WELCOME_COPY.en.features[i].id, WELCOME_COPY.km.features[i].id);
    assert.equal(WELCOME_COPY.en.features[i].benefits.length, 6);
    assert.equal(WELCOME_COPY.km.features[i].benefits.length, 6);
    assert.ok(WELCOME_COPY.km.features[i].title.trim().length > 0);
  }

  assert.equal(WELCOME_COPY.en.overviewStats.length, WELCOME_COPY.km.overviewStats.length);
  assert.equal(WELCOME_COPY.en.securityItems.length, WELCOME_COPY.km.securityItems.length);
  assert.equal(WELCOME_COPY.en.quizDemoCards.length, WELCOME_COPY.km.quizDemoCards.length);
});

test('SIDEBAR_COPY and AUTH_COPY have matching non-empty keys in both en and km', () => {
  for (const key of Object.keys(SIDEBAR_COPY.en) as Array<keyof typeof SIDEBAR_COPY.en>) {
    assert.ok(SIDEBAR_COPY.km[key]?.trim().length > 0, `Missing km sidebar key: ${key}`);
  }
  for (const key of Object.keys(AUTH_COPY.en) as Array<keyof typeof AUTH_COPY.en>) {
    assert.ok(AUTH_COPY.km[key]?.trim().length > 0, `Missing km auth key: ${key}`);
  }
});
