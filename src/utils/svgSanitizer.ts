/**
 * Strictly sanitizes AI-generated SVG artwork before wrapping it as a safe base64
 * data:image/svg+xml URI inside an <img> tag. Blocks scripts, event handlers,
 * foreignObject, embedded HTML, and external URL references.
 */
export function sanitizeGeneratedSvg(rawOutput: string): string | null {
  if (!rawOutput || typeof rawOutput !== 'string') return null;

  const fenced = rawOutput.match(/```(?:svg|xml)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : rawOutput;

  const match = candidate.match(/<svg\b[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0];

  // Drop dangerous tags completely
  svg = svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<audio\b[\s\S]*?<\/audio>/gi, '')
    .replace(/<video\b[\s\S]*?<\/video>/gi, '');

  // Strip @import and url(http...) inside <style> blocks
  svg = svg.replace(/<style\b[\s\S]*?<\/style>/gi, (block) =>
    block
      .replace(/@import[^;]*;/gi, '')
      .replace(/url\(\s*['"]?\s*(?:https?:|javascript:|data:)[^)]*\)/gi, 'none')
  );

  // Strip inline event handlers (on*) and unsafe href/src attributes
  svg = svg
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:https?:|\/\/|javascript:|data:)[^"]*"|'\s*(?:https?:|\/\/|javascript:|data:)[^']*')/gi,
      ''
    )
    .replace(
      /\s+src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      ''
    );

  // Ensure xmlns and clean viewBox
  if (!/\bxmlns\s*=/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox\s*=/i.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg viewBox="0 0 1024 768"');
  }

  return svg.trim();
}
