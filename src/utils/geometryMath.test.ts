import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRightTriangleInfographicSvg,
  parseRightTriangleSpec,
} from './geometryMath.ts';

test('parseRightTriangleSpec parses complete Pythagorean 3-4-5 example and verifies accuracy', () => {
  const prompt = `Create a right triangle ABC: Angle C = 90°, AC = a = 3, CB = b = 4, AB = c = 5. Display formula a² + b² = c²`;
  const spec = parseRightTriangleSpec(prompt, true);
  assert.ok(spec);
  assert.equal(spec.rightAngleVertex, 'C');
  assert.equal(spec.verticalLen, 3);
  assert.equal(spec.horizontalLen, 4);
  assert.equal(spec.hypotenuseLen, 5);
  assert.equal(spec.isCompleteVerification, true);
  assert.equal(spec.showWorkedCalculation, true);

  const svg = buildRightTriangleInfographicSvg(spec);
  assert.ok(svg.includes('a² + b² = c²'));
  assert.ok(svg.includes('90°'));
  assert.ok(svg.includes('3² + 4² = 5²'));
  assert.ok(svg.includes('9 + 16 = 25'));
  assert.ok(svg.includes('25 = 25'));
  assert.ok(!svg.includes('<script'));
});

test('parseRightTriangleSpec hides final answer in coach mode when one side is unknown', () => {
  const prompt = `ត្រីកោណកែង ABC មានមុំកែងត្រង់ B, AB = 6cm, BC = 8cm ជួយគូសរូបលើក្រដាស`;
  const spec = parseRightTriangleSpec(prompt, true);
  assert.ok(spec);
  assert.equal(spec.rightAngleVertex, 'B');
  assert.equal(spec.unknownSide, 'c');
  assert.equal(spec.showWorkedCalculation, false);
  assert.equal(spec.hypotenuseLen, null);

  const svg = buildRightTriangleInfographicSvg(spec);
  assert.ok(svg.includes('6 cm'));
  assert.ok(svg.includes('8 cm'));
  assert.ok(svg.includes('c = ?'));
  assert.ok(!svg.includes('= 10'));
});

test('parseRightTriangleSpec rejects contradictory triples and non-triangle physics prompts', () => {
  assert.equal(
    parseRightTriangleSpec('Right triangle ABC angle C = 90°, a = 3, b = 4, c = 10', false),
    null
  );
  assert.equal(
    parseRightTriangleSpec('Draw an electric circuit with a 9V battery and resistor', false),
    null
  );
});
