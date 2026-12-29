export interface RightTriangleSpec {
  vertices: [string, string, string]; // [top, rightAngleCorner, bottomRight]
  rightAngleVertex: string;
  verticalLegName: string; // e.g. 'a'
  horizontalLegName: string; // e.g. 'b'
  hypotenuseName: string; // e.g. 'c'
  verticalLen: number | null; // exact given numeric length of vertical leg (a)
  horizontalLen: number | null; // exact given numeric length of horizontal leg (b)
  hypotenuseLen: number | null; // exact given numeric length of hypotenuse (c)
  unit: string;
  showWorkedCalculation: boolean;
  isCompleteVerification: boolean;
  unknownSide: 'a' | 'b' | 'c' | null;
}

const RIGHT_TRIANGLE_TRIGGER_REGEX =
  /(ត្រីកោណ\s*កែង|ពីតាករ|ពីតាគរ|មុំ\s*កែង|មុំ\s*[A-Z]\s*=\s*90|right[\s-]*triangle|pythagorean|pythagoras|hypotenuse|a\s*[²2]\s*\+\s*b\s*[²2]\s*=\s*c\s*[²2]|a\^2\s*\+\s*b\^2\s*=\s*c\^2)/i;

const NON_TRIANGLE_SHAPE_REGEX =
  /(circle|រង្វង់|cylinder|ស៊ីឡាំង|sphere|ស្វ៊ែរ|cube|គូប|pyramid|ពីរ៉ាមីត|\bcone\b|(?<!ត្រី)កោណ|rectangle|ចតុកោណកែង|square|ការេ|ការ៉េ|polygon|ពហុកោណ|trapezoid|ចតុកោណព្នាយ|parallelogram|ប្រលេឡូក្រាម|circuit|សៀគ្វី|wave|រលក|pendulum|ប៉ោល|lens|កញ្ចក់|force|កម្លាំង|inclined\s*plane|ផ្ទៃទេរ|projectile|velocity|acceleration|vector\s+sum)/i;

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtNum(val: number): string {
  if (Math.abs(val - Math.round(val)) < 1e-6) return String(Math.round(val));
  return Number(val.toFixed(2)).toString();
}

function edgeKey(u: string, v: string): string {
  return [u.toUpperCase(), v.toUpperCase()].sort().join('');
}

function extractUnit(text: string): string {
  const m = text.match(/\b\d+(?:\.\d+)?\s*(cm|mm|km|m|in|ft)\b/i);
  return m ? m[1].toLowerCase() : '';
}

function extractNamedLengths(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  const patterns: RegExp[] = [
    // e.g. AC = a = 3, CB = b = 4, AB = c = 5
    /\b([A-Z]{2})\s*=\s*([abc])\s*=\s*(\d+(?:\.\d+)?)/gi,
    // e.g. AC = 6 cm, BC = 8
    /\b([A-Z]{2})\s*=\s*(\d+(?:\.\d+)?)/g,
    // e.g. a = 3, b = 4, c = 5
    /(?:^|[\s,;(\[])([abc])\s*=\s*(\d+(?:\.\d+)?)(?=$|[\s,;.)\]])/gi,
  ];

  for (const m of text.matchAll(patterns[0])) {
    const seg = edgeKey(m[1][0], m[1][1]);
    const letter = m[2].toLowerCase();
    const num = Number(m[3]);
    if (Number.isFinite(num) && num > 0) {
      out[seg] = num;
      out[letter] = num;
    }
  }
  for (const m of text.matchAll(patterns[1])) {
    const seg = edgeKey(m[1][0], m[1][1]);
    const num = Number(m[2]);
    if (Number.isFinite(num) && num > 0 && out[seg] === undefined) {
      out[seg] = num;
    }
  }
  for (const m of text.matchAll(patterns[2])) {
    const letter = m[1].toLowerCase();
    const num = Number(m[2]);
    if (Number.isFinite(num) && num > 0 && out[letter] === undefined) {
      out[letter] = num;
    }
  }
  return out;
}

/**
 * Parses a right-triangle / Pythagorean prompt into an exact, mathematically verified spec.
 * Returns null if the prompt is not a right triangle, specifies contradictory numbers,
 * or asks for another shape/physics diagram.
 */
export function parseRightTriangleSpec(
  prompt: string,
  hideFinalAnswer: boolean
): RightTriangleSpec | null {
  const clean = (prompt ?? '').trim();
  if (!clean) return null;
  if (!RIGHT_TRIANGLE_TRIGGER_REGEX.test(clean)) return null;
  if (NON_TRIANGLE_SHAPE_REGEX.test(clean)) return null;

  // Detect vertex triple (e.g., ABC, PQR, DEF), default ABC
  const tripleMatch = clean.match(
    /(?:triangle|ត្រីកោណ(?:\s*កែង)?)\s+([A-Z])([A-Z])([A-Z])\b/i
  );
  const rawLetters = tripleMatch
    ? [tripleMatch[1].toUpperCase(), tripleMatch[2].toUpperCase(), tripleMatch[3].toUpperCase()]
    : ['A', 'B', 'C'];
  const uniqueLetters = [...new Set(rawLetters)];
  const [v1, v2, v3] = uniqueLetters.length === 3 ? uniqueLetters : ['A', 'B', 'C'];

  // Detect right-angle vertex (default C if present in triple, else v2)
  const rightVertexMatch =
    clean.match(/(?:right\s+angle\s+at|angle|មុំកែងត្រង់|មុំកែង|មុំ)\s*([A-Z])(?:\s*=\s*90|\s|[,.;)]|$)/i);
  let rightAngleVertex = rawLetters.includes('C') ? 'C' : v2;
  if (rightVertexMatch) {
    const cand = rightVertexMatch[1].toUpperCase();
    if ([v1, v2, v3].includes(cand)) {
      rightAngleVertex = cand;
    }
  }

  const others = [v1, v2, v3].filter((v) => v !== rightAngleVertex);
  const topVertex = others[0];
  const bottomRightVertex = others[1];

  const vertEdge = edgeKey(topVertex, rightAngleVertex);
  const horizEdge = edgeKey(rightAngleVertex, bottomRightVertex);
  const hypEdge = edgeKey(topVertex, bottomRightVertex);

  const vals = extractNamedLengths(clean);
  let a = vals[vertEdge] ?? vals.a ?? null;
  let b = vals[horizEdge] ?? vals.b ?? null;
  let c = vals[hypEdge] ?? vals.c ?? null;

  const givenCount = [a, b, c].filter((v) => v !== null).length;
  const isCompleteVerification = a !== null && b !== null && c !== null;

  // Strict accuracy check: reject contradictory triples rather than drawing a false right triangle
  if (isCompleteVerification) {
    const diff = Math.abs(a! * a! + b! * b! - c! * c!);
    if (diff > Math.max(0.05, c! * c! * 0.015)) {
      return null;
    }
  }
  if (c !== null && a !== null && c <= a) return null;
  if (c !== null && b !== null && c <= b) return null;

  let unknownSide: 'a' | 'b' | 'c' | null = null;
  if (givenCount === 2) {
    if (c === null) unknownSide = 'c';
    else if (a === null) unknownSide = 'a';
    else if (b === null) unknownSide = 'b';
  }

  const showWorkedCalculation =
    isCompleteVerification || (!hideFinalAnswer && givenCount === 2);

  // Fill the missing leg/hypotenuse ONLY when computing worked output or when none are given
  if (showWorkedCalculation && givenCount === 2) {
    if (c === null && a !== null && b !== null) c = Math.sqrt(a * a + b * b);
    else if (a === null && c !== null && b !== null) a = Math.sqrt(c * c - b * b);
    else if (b === null && c !== null && a !== null) b = Math.sqrt(c * c - a * a);
  }

  const unit = extractUnit(clean);

  return {
    vertices: [topVertex, rightAngleVertex, bottomRightVertex],
    rightAngleVertex,
    verticalLegName: 'a',
    horizontalLegName: 'b',
    hypotenuseName: 'c',
    verticalLen: a,
    horizontalLen: b,
    hypotenuseLen: c,
    unit,
    showWorkedCalculation,
    isCompleteVerification,
    unknownSide,
  };
}

/**
 * Builds a mathematically exact 1024x768 sky-blue & white educational infographic SVG
 * matching the user's textbook Pythagorean reference style.
 */
export function buildRightTriangleInfographicSvg(spec: RightTriangleSpec): string {
  const [topV, cornerV, rightV] = spec.vertices;
  const uSuffix = spec.unit ? ` ${spec.unit}` : '';

  // Compute exact proportional leg lengths for plotting
  let drawA = spec.verticalLen ?? 3;
  let drawB = spec.horizontalLen ?? 4;
  if (spec.verticalLen !== null && spec.horizontalLen === null && spec.hypotenuseLen !== null) {
    drawB = Math.sqrt(Math.max(1, spec.hypotenuseLen ** 2 - spec.verticalLen ** 2));
  } else if (spec.horizontalLen !== null && spec.verticalLen === null && spec.hypotenuseLen !== null) {
    drawA = Math.sqrt(Math.max(1, spec.hypotenuseLen ** 2 - spec.horizontalLen ** 2));
  } else if (spec.verticalLen === null && spec.horizontalLen === null) {
    drawA = 3;
    drawB = 4;
  }

  // Fit precisely inside the left hero box x=[120..445], y=[115..385]
  const maxW = 315;
  const maxH = 250;
  const scale = Math.min(maxW / drawB, maxH / drawA);
  const wPx = drawB * scale;
  const hPx = drawA * scale;

  const cx = 118 + (maxW - wPx) * 0.35;
  const cy = 390 - (maxH - hPx) * 0.35;
  const ax = cx;
  const ay = cy - hPx;
  const bx = cx + wPx;
  const by = cy;

  const sq = Math.max(20, Math.min(34, wPx * 0.12, hPx * 0.12));

  // Side labels (outside midpoints, zero overlap)
  const labelA =
    spec.verticalLen !== null
      ? `a = ${fmtNum(spec.verticalLen)}${uSuffix}`
      : spec.unknownSide === 'a'
        ? 'a = ?'
        : 'a';
  const labelB =
    spec.horizontalLen !== null
      ? `b = ${fmtNum(spec.horizontalLen)}${uSuffix}`
      : spec.unknownSide === 'b'
        ? 'b = ?'
        : 'b';
  const labelC =
    spec.hypotenuseLen !== null
      ? `c = ${fmtNum(spec.hypotenuseLen)}${uSuffix}`
      : spec.unknownSide === 'c'
        ? 'c = ?'
        : 'c';

  const aColor = spec.unknownSide === 'a' && !spec.showWorkedCalculation ? '#DC2626' : '#E11D48';
  const bColor = spec.unknownSide === 'b' && !spec.showWorkedCalculation ? '#DC2626' : '#E11D48';
  const cColor = spec.unknownSide === 'c' && !spec.showWorkedCalculation ? '#DC2626' : '#E11D48';

  // Hypotenuse normal pointing up-right away from the triangle interior
  const hypMidX = (ax + bx) / 2;
  const hypMidY = (ay + by) / 2;
  const hypLenPx = Math.hypot(bx - ax, by - ay);
  const nx = (by - ay) / hypLenPx; // points right-up
  const ny = -(bx - ax) / hypLenPx;
  const cLabelX = hypMidX + nx * 28;
  const cLabelY = hypMidY + ny * 26;

  // Mini triangle inside bottom-left panel
  const mScale = Math.min(130 / drawB, 96 / drawA);
  const mW = drawB * mScale;
  const mH = drawA * mScale;
  const mCx = 128;
  const mCy = 682;
  const mAx = mCx;
  const mAy = mCy - mH;
  const mBx = mCx + mW;
  const mBy = mCy;
  const mSq = Math.max(12, Math.min(18, mW * 0.14, mH * 0.14));

  const mALabel =
    spec.verticalLen !== null ? fmtNum(spec.verticalLen) : spec.unknownSide === 'a' ? '?' : 'a';
  const mBLabel =
    spec.horizontalLen !== null ? fmtNum(spec.horizontalLen) : spec.unknownSide === 'b' ? '?' : 'b';
  const mCLabel =
    spec.hypotenuseLen !== null ? fmtNum(spec.hypotenuseLen) : spec.unknownSide === 'c' ? '?' : 'c';

  // Bottom calculation lines
  let bottomTitle = 'EXAMPLE & VERIFICATION';
  let line1 = 'a² + b² = c²';
  let line2 = 'Check sides using Pythagorean theorem';
  let line3 = 'Substitute known leg lengths into the formula';
  let badgeText = '90° RIGHT';
  let badgeSub = '';

  const aVal = spec.verticalLen;
  const bVal = spec.horizontalLen;
  const cVal = spec.hypotenuseLen;

  if (spec.showWorkedCalculation && aVal !== null && bVal !== null && cVal !== null) {
    const a2 = fmtNum(aVal * aVal);
    const b2 = fmtNum(bVal * bVal);
    const c2 = fmtNum(cVal * cVal);
    const sum = fmtNum(aVal * aVal + bVal * bVal);
    if (spec.isCompleteVerification) {
      bottomTitle = 'VERIFICATION';
      line1 = `${fmtNum(aVal)}² + ${fmtNum(bVal)}² = ${fmtNum(cVal)}²`;
      line2 = `${a2} + ${b2} = ${c2}`;
      line3 = `${sum} = ${c2}`;
      badgeText = `${sum} = ${c2}`;
      badgeSub = 'VERIFIED';
    } else if (spec.unknownSide === 'c') {
      bottomTitle = 'SOLUTION';
      line1 = `c² = a² + b² = ${fmtNum(aVal)}² + ${fmtNum(bVal)}²`;
      line2 = `c² = ${a2} + ${b2} = ${sum}`;
      line3 = `c = √${sum} = ${fmtNum(cVal)}${uSuffix}`;
      badgeText = `c = ${fmtNum(cVal)}${uSuffix}`;
      badgeSub = 'RESULT';
    } else if (spec.unknownSide === 'a') {
      bottomTitle = 'SOLUTION';
      line1 = `a² = c² - b² = ${fmtNum(cVal)}² - ${fmtNum(bVal)}²`;
      line2 = `a² = ${c2} - ${b2} = ${fmtNum(aVal * aVal)}`;
      line3 = `a = √${fmtNum(aVal * aVal)} = ${fmtNum(aVal)}${uSuffix}`;
      badgeText = `a = ${fmtNum(aVal)}${uSuffix}`;
      badgeSub = 'RESULT';
    } else if (spec.unknownSide === 'b') {
      bottomTitle = 'SOLUTION';
      line1 = `b² = c² - a² = ${fmtNum(cVal)}² - ${fmtNum(aVal)}²`;
      line2 = `b² = ${c2} - ${a2} = ${fmtNum(bVal * bVal)}`;
      line3 = `b = √${fmtNum(bVal * bVal)} = ${fmtNum(bVal)}${uSuffix}`;
      badgeText = `b = ${fmtNum(bVal)}${uSuffix}`;
      badgeSub = 'RESULT';
    }
  } else if (!spec.showWorkedCalculation && spec.unknownSide !== null) {
    bottomTitle = 'START HERE — FIND ' + spec.unknownSide.toUpperCase();
    if (spec.unknownSide === 'c' && aVal !== null && bVal !== null) {
      line1 = `c² = a² + b² = ${fmtNum(aVal)}² + ${fmtNum(bVal)}²`;
      line2 = `c² = ${fmtNum(aVal * aVal)} + ${fmtNum(bVal * bVal)}`;
      line3 = `Take the square root to find c = ?`;
      badgeText = `c = ?`;
      badgeSub = 'YOUR TURN';
    } else if (spec.unknownSide === 'a' && cVal !== null && bVal !== null) {
      line1 = `a² = c² - b² = ${fmtNum(cVal)}² - ${fmtNum(bVal)}²`;
      line2 = `a² = ${fmtNum(cVal * cVal)} - ${fmtNum(bVal * bVal)}`;
      line3 = `Take the square root to find a = ?`;
      badgeText = `a = ?`;
      badgeSub = 'YOUR TURN';
    } else if (spec.unknownSide === 'b' && cVal !== null && aVal !== null) {
      line1 = `b² = c² - a² = ${fmtNum(cVal)}² - ${fmtNum(aVal)}²`;
      line2 = `b² = ${fmtNum(cVal * cVal)} - ${fmtNum(aVal * aVal)}`;
      line3 = `Take the square root to find b = ?`;
      badgeText = `b = ?`;
      badgeSub = 'YOUR TURN';
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768" role="img" aria-label="Right Triangle ${escapeXml(topV + rightV + cornerV)} Pythagorean Theorem Infographic">
  <defs>
    <linearGradient id="skyBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E0F2FE"/>
      <stop offset="48%" stop-color="#F0F9FF"/>
      <stop offset="100%" stop-color="#DBEAFE"/>
    </linearGradient>
    <radialGradient id="glowLeft" cx="24%" cy="32%" r="36%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowRight" cx="80%" cy="24%" r="38%">
      <stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#BAE6FD" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tabBlue" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#1E3A8A"/>
    </linearGradient>
    <linearGradient id="goldBadge" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FDE047"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
    <linearGradient id="triFill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#BFDBFE" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#E0F2FE" stop-opacity="0.28"/>
    </linearGradient>
    <linearGradient id="cardGlass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.94"/>
      <stop offset="100%" stop-color="#F0F9FF" stop-opacity="0.88"/>
    </linearGradient>
    <pattern id="gridPattern" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#93C5FD" stroke-width="0.9" stroke-opacity="0.26"/>
    </pattern>
  </defs>

  <!-- Clean Sky-Blue & White Educational Canvas -->
  <rect width="1024" height="768" rx="28" fill="url(#skyBg)"/>
  <rect width="1024" height="768" rx="28" fill="url(#glowLeft)"/>
  <rect width="1024" height="768" rx="28" fill="url(#glowRight)"/>
  <rect x="20" y="20" width="984" height="728" rx="22" fill="url(#gridPattern)" stroke="#93C5FD" stroke-width="2"/>

  <!-- Soft Title Tag -->
  <text x="52" y="64" font-family="Inter, Arial, sans-serif" font-size="21" font-weight="800" fill="#1E3A8A">Right Triangle ${escapeXml(topV + rightV + cornerV)} — Pythagorean Theorem</text>
  <line x1="52" y1="76" x2="430" y2="76" stroke="#60A5FA" stroke-width="2.5" stroke-linecap="round"/>

  <!-- HERO MATHEMATICALLY SCALED RIGHT TRIANGLE -->
  <g>
    <!-- Soft outer glow behind triangle -->
    <polygon points="${ax.toFixed(1)},${ay.toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}" fill="url(#triFill)" stroke="#1D4ED8" stroke-width="6.5" stroke-linejoin="round"/>
    <!-- Exact 90-degree square corner marker -->
    <polyline points="${cx.toFixed(1)},${(cy - sq).toFixed(1)} ${(cx + sq).toFixed(1)},${(cy - sq).toFixed(1)} ${(cx + sq).toFixed(1)},${cy.toFixed(1)}" fill="#DBEAFE" fill-opacity="0.65" stroke="#059669" stroke-width="3.2" stroke-linejoin="miter"/>
    <text x="${(cx + sq + 10).toFixed(1)}" y="${(cy - 10).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="800" fill="#047857">90°</text>

    <!-- Vertex dots -->
    <circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="9" fill="#1E3A8A" stroke="#FFFFFF" stroke-width="3"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="#1E3A8A" stroke="#FFFFFF" stroke-width="3"/>
    <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="9" fill="#1E3A8A" stroke="#FFFFFF" stroke-width="3"/>

    <!-- Vertex letters placed strictly outside -->
    <text x="${(ax - 24).toFixed(1)}" y="${(ay - 12).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#0F172A" text-anchor="middle">${escapeXml(topV)}</text>
    <text x="${(cx - 26).toFixed(1)}" y="${(cy + 14).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#0F172A" text-anchor="middle">${escapeXml(cornerV)}</text>
    <text x="${(bx + 26).toFixed(1)}" y="${(by + 14).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="34" font-weight="900" font-style="italic" fill="#0F172A" text-anchor="middle">${escapeXml(rightV)}</text>

    <!-- Side labels in bold crimson -->
    <text x="${(ax - 22).toFixed(1)}" y="${((ay + cy) / 2 + 8).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="800" fill="${aColor}" text-anchor="end">${escapeXml(labelA)}</text>
    <text x="${((cx + bx) / 2).toFixed(1)}" y="${(cy + 40).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="800" fill="${bColor}" text-anchor="middle">${escapeXml(labelB)}</text>
    <text x="${cLabelX.toFixed(1)}" y="${cLabelY.toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="800" fill="${cColor}" text-anchor="start">${escapeXml(labelC)}</text>
  </g>

  <!-- RIGHT TOP CARD: FORMULA -->
  <g>
    <rect x="520" y="74" width="452" height="148" rx="22" fill="url(#cardGlass)" stroke="#60A5FA" stroke-width="2.5"/>
    <rect x="652" y="54" width="188" height="40" rx="14" fill="url(#tabBlue)"/>
    <text x="746" y="81" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="1.2">FORMULA</text>
    <text x="746" y="168" font-family="Inter, Arial, sans-serif" font-size="58" font-weight="900" font-style="italic" fill="#0F172A" text-anchor="middle">a² + b² = c²</text>
  </g>

  <!-- RIGHT MIDDLE CARD: KEY DEFINITIONS -->
  <g>
    <rect x="520" y="268" width="452" height="174" rx="22" fill="url(#cardGlass)" stroke="#60A5FA" stroke-width="2.5"/>
    <rect x="614" y="248" width="264" height="40" rx="14" fill="url(#tabBlue)"/>
    <text x="746" y="275" font-family="Inter, Arial, sans-serif" font-size="17" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="1.1">KEY DEFINITIONS</text>

    <circle cx="556" cy="322" r="7" fill="#E11D48"/>
    <text x="576" y="330" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#0F172A"><tspan font-style="italic" fill="#E11D48">a</tspan> (${escapeXml(topV + cornerV)}) : vertical leg</text>

    <circle cx="556" cy="366" r="7" fill="#E11D48"/>
    <text x="576" y="374" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#0F172A"><tspan font-style="italic" fill="#E11D48">b</tspan> (${escapeXml(cornerV + rightV)}) : base leg</text>

    <circle cx="556" cy="410" r="7" fill="#E11D48"/>
    <text x="576" y="418" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#0F172A"><tspan font-style="italic" fill="#E11D48">c</tspan> (${escapeXml(topV + rightV)}) : hypotenuse</text>
  </g>

  <!-- BOTTOM PANEL: WORKED VERIFICATION OR COACH START -->
  <g>
    <rect x="48" y="492" width="924" height="224" rx="24" fill="url(#cardGlass)" stroke="#60A5FA" stroke-width="2.5"/>
    <rect x="78" y="472" width="${spec.showWorkedCalculation ? '230' : '296'}" height="40" rx="14" fill="url(#tabBlue)"/>
    <text x="${spec.showWorkedCalculation ? '193' : '226'}" y="499" font-family="Inter, Arial, sans-serif" font-size="16.5" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="0.9">${escapeXml(bottomTitle)}</text>

    <!-- Mini scaled reference triangle -->
    <polygon points="${mAx.toFixed(1)},${mAy.toFixed(1)} ${mCx.toFixed(1)},${mCy.toFixed(1)} ${mBx.toFixed(1)},${mBy.toFixed(1)}" fill="#DBEAFE" fill-opacity="0.55" stroke="#1D4ED8" stroke-width="4" stroke-linejoin="round"/>
    <polyline points="${mCx.toFixed(1)},${(mCy - mSq).toFixed(1)} ${(mCx + mSq).toFixed(1)},${(mCy - mSq).toFixed(1)} ${(mCx + mSq).toFixed(1)},${mCy.toFixed(1)}" fill="none" stroke="#059669" stroke-width="2.2"/>
    <circle cx="${mAx.toFixed(1)}" cy="${mAy.toFixed(1)}" r="5" fill="#1E3A8A"/>
    <circle cx="${mCx.toFixed(1)}" cy="${mCy.toFixed(1)}" r="5" fill="#1E3A8A"/>
    <circle cx="${mBx.toFixed(1)}" cy="${mBy.toFixed(1)}" r="5" fill="#1E3A8A"/>
    <text x="${(mAx - 12).toFixed(1)}" y="${((mAy + mCy) / 2 + 6).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800" fill="#0F172A" text-anchor="end">${escapeXml(mALabel)}</text>
    <text x="${((mCx + mBx) / 2).toFixed(1)}" y="${(mCy + 24).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800" fill="#0F172A" text-anchor="middle">${escapeXml(mBLabel)}</text>
    <text x="${((mAx + mBx) / 2 + 16).toFixed(1)}" y="${((mAy + mBy) / 2 - 8).toFixed(1)}" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800" fill="#E11D48" text-anchor="start">${escapeXml(mCLabel)}</text>

    <!-- Vertical divider -->
    <line x1="336" y1="532" x2="336" y2="692" stroke="#93C5FD" stroke-width="2" stroke-dasharray="6 6"/>

    <!-- Exact step-by-step equation lines -->
    <text x="366" y="568" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="800" fill="#0F172A">${escapeXml(line1)}</text>
    <text x="366" y="616" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="700" fill="#1E3A8A">${escapeXml(line2)}</text>
    <text x="366" y="664" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="800" fill="#047857">${escapeXml(line3)}</text>

    <!-- Highlight Golden Result / Coach Pill -->
    <rect x="752" y="576" width="192" height="72" rx="18" fill="url(#goldBadge)" stroke="#D97706" stroke-width="2.5"/>
    <text x="848" y="${badgeSub ? '612' : '620'}" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="900" fill="#451A03" text-anchor="middle">${escapeXml(badgeText)}</text>
    ${badgeSub ? `<text x="848" y="636" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="800" fill="#78350F" text-anchor="middle" letter-spacing="1.2">${escapeXml(badgeSub)}</text>` : ''}
  </g>
</svg>`;
}
