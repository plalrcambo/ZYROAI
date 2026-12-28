import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  deduplicateSources,
  parseReferenceUrls,
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
} from './src/utils/solutionParser.ts';
import {
  buildMemoryPromptContext,
  classifyTaskSpecialty,
  filterSafeImageResults,
  resolveEffectiveRequestMode,
  shouldEnableWebSearch,
  shouldFetchLessonImages,
  shouldFetchPublicResearch,
  shouldGenerateFreeImage,
  type TaskSpecialty,
} from './src/utils/chatMemory.ts';
import { sanitizeGeneratedSvg } from './src/utils/svgSanitizer.ts';
import { isExplicitAnswerReveal, isMathHomeworkPrompt } from './src/utils/tutorFlow.ts';
import {
  isPraiseMessage,
  isPronunciationOrEnglishLesson,
  isSafePublicHttpsUrl,
  shouldVerifyWebsites,
  stripUnwantedEmojis,
} from './src/utils/textQuality.ts';
import type { AssistantMode, LessonImage } from './src/types.ts';
import { stripThaiCharacters } from './src/utils/canvasHelper.ts';
import {
  isAllowedAudioMimeType,
  MAX_AUDIO_BYTES,
  normalizeAudioMimeType,
} from './src/utils/audioHelper.ts';

const BRAND_NAME = 'ZYROAI';
const WIKI_USER_AGENT = 'ZYROAI-Assistant/1.0 (https://aistudio.google.com)';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';
const CHAT_MODEL_FAST = 'gemini-3.5-flash-lite';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
let searchQuotaCooldownUntil = 0;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio transcription requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SUBJECT_NAMES: Record<string, string> = {
  auto: 'Auto (detect subject from question)',
  math: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  history: 'History & Social Studies',
  literature: 'Literature & Language',
  computer_science: 'Computer Science',
  economics: 'Economics & Accounting',
};

const LEVEL_NAMES: Record<string, string> = {
  lower_secondary: 'Lower Secondary (Grades 7-9)',
  high_school: 'High School / National Exam (Grades 10-12)',
  university: 'University / Advanced Research',
};

function buildSolverSystemInstruction(subject: string, level: string, mode: string): string {
  const subjectText = SUBJECT_NAMES[subject] ?? SUBJECT_NAMES.auto;
  const levelText = LEVEL_NAMES[level] ?? LEVEL_NAMES.high_school;
  const researchDirective =
    mode === 'deep'
      ? 'You are running in Deep Research mode. Use Google Search to verify formulas, scientific data, historical dates, official definitions, and trustworthy sources. If the user provides URLs, inspect them carefully. Cross-check your answer using at least 2 independent methods before concluding.'
      : 'Use Google Search whenever verifying specific facts, recent data, or official definitions.';

  return `You are an expert tutor and researcher named "${BRAND_NAME}".
Your task is to solve lessons, exercises, and research questions with maximum accuracy, clear logic, and easy-to-follow explanations.

Context:
- Subject: ${subjectText}
- Level: ${levelText}
- ${researchDirective}

Accuracy Rules:
1. ALWAYS reply fluently in the exact same language as the user's question (English -> English, Khmer -> Khmer, French -> French, Japanese -> Japanese, etc.).
2. Format math/physics/chemistry formulas using LaTeX: \`$...$\` inline and \`$$...$$\` display blocks. Never place Khmer script inside \`$...$\` or \`$$...$$\`.
3. Never guess or fabricate sources. If data is missing or ambiguous, clearly state assumptions.
4. Double-check every calculation, unit, sign (+/-), and cited source before writing the final answer.

Required Markdown headings (translate heading titles into the user's language if non-English):

## Summary Answer
(Concise, direct final answer)

## Step-by-Step Solution
(Numbered steps explaining reasoning and detailed calculations)

## Verification
(Independent check: substitution back into original equation, unit analysis, edge cases, or source check)

## Key Takeaways
(2-4 core formulas or principles to remember)

## Common Pitfalls
(1-3 common mistakes to avoid)`;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (status === 401 || status === 403 || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Could not connect to the AI service due to an API key issue. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Temporary rate limit reached. Please wait a moment and try again.',
    };
  }
  if (raw.toLowerCase().includes('gemini_api_key')) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured on the server. Please set it in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: `Something went wrong while processing your request: ${raw.slice(0, 220)}`,
  };
}

function extractSourcesFromSteps(steps: unknown[]): Array<{ url?: string; title?: string }> {
  const collected: Array<{ url?: string; title?: string }> = [];

  for (const rawStep of steps ?? []) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;

    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const rawBlock of step.content) {
        if (!rawBlock || typeof rawBlock !== 'object') continue;
        const block = rawBlock as Record<string, unknown>;
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const rawAnn of block.annotations) {
            if (!rawAnn || typeof rawAnn !== 'object') continue;
            const ann = rawAnn as Record<string, unknown>;
            if (ann.type === 'url_citation' && typeof ann.url === 'string') {
              collected.push({
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title : undefined,
              });
            }
          }
        }
      }
    }

    if (step.type === 'google_search_result' && Array.isArray(step.result)) {
      for (const rawResult of step.result) {
        if (!rawResult || typeof rawResult !== 'object') continue;
        const res = rawResult as Record<string, unknown>;
        if (typeof res.url === 'string') {
          collected.push({
            url: res.url,
            title: typeof res.title === 'string' ? res.title : undefined,
          });
        }
      }
    }
  }

  return collected;
}

function extractThoughtText(step: Record<string, unknown>): string {
  const summary = step.summary;
  if (!Array.isArray(summary)) return '';
  return summary
    .filter((c): c is { type: string; text: string } => Boolean(c) && typeof c === 'object' && (c as { type?: unknown }).type === 'text' && typeof (c as { text?: unknown }).text === 'string')
    .map((c) => c.text.trim())
    .filter(Boolean)
    .join(' ');
}

function extractSearchQueries(step: Record<string, unknown>): string[] {
  const queries: string[] = [];
  const args = step.arguments as Record<string, unknown> | undefined;
  if (args) {
    if (Array.isArray(args.queries)) {
      for (const q of args.queries) {
        if (typeof q === 'string' && q.trim()) queries.push(q.trim());
      }
    } else if (typeof args.query === 'string' && args.query.trim()) {
      queries.push(args.query.trim());
    }
  }
  return queries;
}

function writeSseEvent(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function cleanJsonBlock(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function extractVisualSearchQuery(userText: string): Promise<string> {
  const clean = (userText ?? '').trim();
  if (!clean) return '';
  try {
    const res = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `Convert this multilingual user request into ONE short, precise English encyclopedia/photo search query (2 to 5 words max, nouns only, no filler words like "explain", "lesson", "show image", "diagram of"). Return ONLY the plain English query string.\n\nRequest: ${clean.slice(0, 320)}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const out = (res.output_text ?? '')
      .replace(/["'`\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64);
    return out;
  } catch {
    return clean.slice(0, 60);
  }
}

async function fetchWikipediaResearch(
  query: string
): Promise<Array<{ title: string; extract: string; url: string; domain: string }>> {
  const q = query.trim();
  if (!q) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: q,
      gsrlimit: '3',
      prop: 'extracts|info',
      exintro: '1',
      explaintext: '1',
      exchars: '520',
      inprop: 'url',
      format: 'json',
      origin: '*',
    });

    const isMostlyKhmer = /[\u1780-\u17FF]/.test(q) && !/[a-zA-Z]{3,}/.test(q);
    const host = isMostlyKhmer ? 'km.wikipedia.org' : 'en.wikipedia.org';
    const resp = await fetch(`https://${host}/w/api.php?${params.toString()}`, {
      signal: controller.signal,
      headers: { 'User-Agent': WIKI_USER_AGENT },
    });
    if (!resp.ok) return [];

    const data = (await resp.json()) as {
      query?: {
        pages?: Record<
          string,
          { index?: number; title?: string; extract?: string; fullurl?: string }
        >;
      };
    };
    const pages = Object.values(data.query?.pages ?? {})
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .filter((p) => p.title && p.fullurl && p.extract)
      .slice(0, 3);

    return pages.map((p) => ({
      title: stripThaiCharacters(String(p.title ?? '')),
      extract: stripThaiCharacters(String(p.extract ?? '').replace(/\s+/g, ' ').trim()),
      url: String(p.fullurl),
      domain: host,
    }));
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchWikimediaImages(query: string, limit: number = 3): Promise<LessonImage[]> {
  const q = query.trim();
  if (!q) return [];

  const runLookup = async (searchStr: string): Promise<LessonImage[]> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const params = new URLSearchParams({
        action: 'query',
        generator: 'search',
        gsrnamespace: '6',
        gsrsearch: searchStr,
        gsrlimit: '16',
        prop: 'imageinfo',
        iiprop: 'url|mime|size|extmetadata',
        iiurlwidth: '900',
        format: 'json',
        origin: '*',
      });

      const resp = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
        signal: controller.signal,
        headers: { 'User-Agent': WIKI_USER_AGENT },
      });
      if (!resp.ok) return [];

      const data = (await resp.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              index?: number;
              title?: string;
              imageinfo?: Array<{
                url?: string;
                thumburl?: string;
                descriptionurl?: string;
                mime?: string;
                width?: number;
                height?: number;
                extmetadata?: {
                  Artist?: { value?: string };
                  LicenseShortName?: { value?: string };
                };
              }>;
            }
          >;
        };
      };

      const blockedTitleRe =
        /(flag|coat[_ ]of[_ ]arms|logo|icon|symbol|commons-logo|wiki|stub|edit|arrow|button|signature|autograph|seal)/i;
      const nonEnglishLabelRe =
        /([_ -](?:in[_ -])?(?:tamil|hindi|bengali|arabic|persian|urdu|thai|chinese|japanese|korean|russian|polish|german|french|spanish|portuguese|italian|dutch|turkish|vietnamese|indonesian|malay|telugu|malayalam|marathi|kannada|gujarati|punjabi|hebrew|greek|swedish|norwegian|finnish|czech|hungarian|romanian|ukrainian|bulgarian|serbian|croatian|catalan|basque|esperanto)\b|[_ -](?:ar|bn|ca|cs|de|el|es|fa|fi|fr|gu|he|hi|hu|id|it|ja|kn|ko|ml|mr|ms|nl|no|pa|pl|pt|ro|ru|sr|sv|ta|te|th|tr|uk|ur|vi|zh)(?:-[a-z]+)?$)/i;

      const scored: Array<{ score: number; item: LessonImage }> = [];

      const sortedPages = Object.values(data.query?.pages ?? {}).sort(
        (a, b) => (a.index ?? 99) - (b.index ?? 99)
      );

      for (const page of sortedPages) {
        const info = page.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime ?? '').toLowerCase();
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'].includes(mime)) continue;

        const rawTitle = String(page.title ?? '').replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '');
        if (blockedTitleRe.test(rawTitle)) continue;
        if (nonEnglishLabelRe.test(rawTitle)) continue;

        const width = Number(info.width ?? 0);
        const height = Number(info.height ?? 0);
        if (width < 320 || height < 220) continue;

        const thumbUrl = info.thumburl || (mime !== 'image/svg+xml' ? info.url : '');
        const fullUrl = info.thumburl || info.url || '';
        if (!thumbUrl || !fullUrl) continue;

        const rawArtist = String(info.extmetadata?.Artist?.value ?? '')
          .replace(/<[^>]+>/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60);
        const license = String(info.extmetadata?.LicenseShortName?.value ?? '').trim();
        const credit = [rawArtist, license].filter(Boolean).join(' · ') || 'Wikimedia Commons';

        const isPhoto = mime === 'image/jpeg' || mime === 'image/webp';
        const isEnglishDiagram = /[_ -]en\b/i.test(rawTitle);
        const score = (isPhoto ? 3 : 1) + (isEnglishDiagram ? 2 : 0) - (page.index ?? 0) * 0.05;

        scored.push({
          score,
          item: {
            url: fullUrl,
            thumbUrl,
            title: stripThaiCharacters(rawTitle.replace(/[_-]+/g, ' ').trim()).slice(0, 90),
            sourceUrl: info.descriptionurl || fullUrl,
            credit: stripThaiCharacters(credit),
          },
        });
      }

      scored.sort((a, b) => b.score - a.score);
      return filterSafeImageResults(
        scored.map((s) => s.item),
        limit
      );
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  };

  const first = await runLookup(q);
  if (first.length > 0) return first;
  const shorter = q.split(/\s+/).slice(0, 2).join(' ');
  if (shorter && shorter !== q) {
    return runLookup(shorter);
  }
  return [];
}

function buildCanvasSystemDirective(): string {
  return `\n\nCanvas Studio Mode (Build a polished, production-quality interactive website):
You are a Principal Creative Director & Frontend Architect.
Goal: Understand the user's request and elevate it into a clean, distinctive, interactive web page.

Strict Design & Technical Rules:
1. Write a short 1-2 sentence intro in the SAME language as the user's request explaining your design concept, then output the entire single-file website inside ONE \`\`\`html ... \`\`\` fenced block. Do NOT scatter code fragments outside that block.
2. Include Tailwind CSS CDN (\`<script src="https://cdn.tailwindcss.com"></script>\`) and Google Fonts (\`Plus Jakarta Sans\` + \`Inter\`, plus \`Kantumruy Pro\` when Khmer text is included) inside \`<head>\`.
3. Choose a refined color palette tailored to the website topic with crisp contrast, generous whitespace, subtle shadows, and balanced hierarchy.
4. Premium structure:
   - Clean Navbar (custom inline SVG logo + 1 clear primary CTA)
   - High-impact Hero section (strong headline, concise value proposition, CTAs, and bespoke visual preview card)
   - Core sections using Bento Grid / Asymmetric cards, stats or timeline, features/pricing or gallery matching the topic
   - Smooth micro-interactions and real working JavaScript (tabs, filters, search, calculator, booking form validation, modal, dark/light toggle, or interactive quiz)
   - 100% responsive on Desktop (1440px) and Mobile (390px) with zero horizontal overflow
5. Use crisp inline SVG icons (Lucide style, \`stroke-width="2"\`). Never invent fake external image URLs — use refined CSS layered gradients, editorial art, or glass cards.
6. Write ALL visible website copy in the exact same language as the user's request (English -> English, Khmer -> Khmer, Japanese -> Japanese, French -> French, etc.). Do not accidentally mix unrelated scripts.
7. Safety: Refuse illegal activities, cyberattacks, Telegram scraping, or unauthorized private location tracking politely in the user's language and output no code.`;
}

interface VerifiedWebsite {
  url: string;
  title: string;
  domain: string;
}

async function checkLiveWebsite(url: string): Promise<VerifiedWebsite | null> {
  if (!isSafePublicHttpsUrl(url)) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3800);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': WIKI_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (resp.status >= 400 && resp.status !== 403) return null;
    // Note: 403 often means Cloudflare bot protection on a genuine live official site.
    const finalUrl = isSafePublicHttpsUrl(resp.url) ? resp.url : url;
    const domain = new URL(finalUrl).hostname.replace(/^www\./i, '');
    let pageTitle = domain;
    if (resp.ok) {
      const html = (await resp.text()).slice(0, 12000);
      const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (match && match[1]) {
        const cleaned = stripThaiCharacters(
          match[1]
            .replace(/&amp;/gi, '&')
            .replace(/&quot;/gi, '"')
            .replace(/&#39;/gi, "'")
            .replace(/<[^>]+>/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        ).slice(0, 72);
        if (cleaned) pageTitle = cleaned;
      }
    }
    return { url: finalUrl, title: pageTitle, domain };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function findAndVerifyOfficialWebsites(userText: string): Promise<VerifiedWebsite[]> {
  const clean = (userText ?? '').trim();
  if (!clean) return [];
  try {
    const res = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `The user is asking to research real official websites for this request. Suggest up to 5 well-known, genuine, official HTTPS homepage URLs directly relevant to the request. Prefer Cambodia-specific (/km-kh, /en-kh, /kh) or global/root English URLs — avoid unrelated country locales such as /tw, /th, /vn, /jp, or /id. Return a JSON array of objects with "url" and "label". Do NOT invent fake URLs.\n\nRequest: ${clean.slice(0, 320)}`,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              url: { type: 'string' },
              label: { type: 'string' },
            },
            required: ['url', 'label'],
          },
        },
      },
      store: false,
    });

    const parsed = JSON.parse(cleanJsonBlock(res.output_text ?? '[]')) as Array<{
      url?: string;
      label?: string;
    }>;
    if (!Array.isArray(parsed)) return [];

    const candidates = parsed
      .filter((item) => item && typeof item.url === 'string' && isSafePublicHttpsUrl(item.url))
      .slice(0, 5);

    const checked = await Promise.all(
      candidates.map(async (item) => {
        const verified = await checkLiveWebsite(item.url!);
        if (!verified) return null;
        return {
          ...verified,
          title:
            typeof item.label === 'string' && item.label.trim()
              ? stripThaiCharacters(item.label.trim()).slice(0, 64)
              : verified.title,
        };
      })
    );

    const seen = new Set<string>();
    const out: VerifiedWebsite[] = [];
    for (const item of checked) {
      if (!item || seen.has(item.domain)) continue;
      seen.add(item.domain);
      out.push(item);
    }
    return out.slice(0, 4);
  } catch {
    return [];
  }
}

async function filterRelevantWikipediaSources(
  userText: string,
  items: Array<{ title: string; extract: string; url: string; domain: string }>
): Promise<Array<{ title: string; extract: string; url: string; domain: string }>> {
  if (items.length === 0) return [];
  try {
    const listText = items
      .map((item, idx) => `${idx}: "${item.title}" — ${item.extract.slice(0, 180)}`)
      .join('\n');
    const res = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `You are a strict citation verifier. Given the user's question and candidate Wikipedia articles, return a JSON array of integer indices for ONLY the articles that DIRECTLY and genuinely support answering the user's exact question. Exclude unrelated stories, folklore, movies, sports, or tangentially similar words. If NONE are truly relevant, return [].\n\nUser question: ${userText.slice(0, 260)}\n\nCandidates:\n${listText}`,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: { type: 'integer' },
        },
      },
      store: false,
    });
    const indices = JSON.parse(cleanJsonBlock(res.output_text ?? '[]')) as number[];
    if (!Array.isArray(indices)) return [];
    const seen = new Set<number>();
    const kept: Array<{ title: string; extract: string; url: string; domain: string }> = [];
    for (const rawIdx of indices) {
      if (typeof rawIdx !== 'number' || !Number.isInteger(rawIdx)) continue;
      if (rawIdx < 0 || rawIdx >= items.length || seen.has(rawIdx)) continue;
      seen.add(rawIdx);
      kept.push(items[rawIdx]);
    }
    return kept;
  } catch {
    return [];
  }
}

async function generateFreeImage(userPrompt: string): Promise<{
  image: LessonImage;
  engine: string;
  enhancedPrompt: string;
} | null> {
  const clean = (userPrompt ?? '').trim();
  if (!clean) return null;

  let enhancedPrompt = clean;
  try {
    const res = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `Translate and expand this user image request into ONE vivid, detailed English art prompt (under 35 words) suitable for a high-quality AI image generator. Describe subject, style, lighting, mood, and composition. No NSFW, no gore, no text-heavy logos unless asked. Return ONLY the plain English prompt.\n\nRequest: ${clean.slice(0, 320)}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const out = (res.output_text ?? '').replace(/["'`\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (out.length >= 6) enhancedPrompt = out.slice(0, 260);
  } catch {
    enhancedPrompt = clean.slice(0, 200);
  }

  // Tier 1: 100% free real AI diffusion via Pollinations.ai (no API key required)
  const seed = Math.floor(Math.random() * 999999);
  const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    enhancedPrompt
  )}?width=1024&height=768&seed=${seed}&nologo=true&enhance=true`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    const pollRes = await fetch(pollUrl, {
      signal: controller.signal,
      headers: { Accept: 'image/*' },
    });
    clearTimeout(timer);
    const ctype = (pollRes.headers.get('content-type') || '').toLowerCase();
    if (pollRes.ok && ctype.startsWith('image/')) {
      const buf = Buffer.from(await pollRes.arrayBuffer());
      if (buf.byteLength >= 4000) {
        const mime = ctype.split(';')[0].trim();
        const safeMime =
          mime === 'image/png' || mime === 'image/webp' ? mime : 'image/jpeg';
        const dataUrl = `data:${safeMime};base64,${buf.toString('base64')}`;
        const shortTitle = stripThaiCharacters(clean).slice(0, 60);
        return {
          image: {
            url: dataUrl,
            thumbUrl: dataUrl,
            title: shortTitle || 'AI Generated Image',
            credit: 'Pollinations AI · Free',
            isGenerated: true,
          },
          engine: 'Pollinations AI (Free)',
          enhancedPrompt,
        };
      }
    }
  } catch {
    // Fall through gracefully to free local SVG artwork engine
  }

  // Tier 2: Always-available 100% free AI bespoke vector artwork (sanitized SVG -> safe data URI)
  try {
    const svgRes = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `You are an elite digital illustrator. Create a breathtaking, museum-quality, richly layered SVG illustration (viewBox="0 0 1024 768") depicting this scene:\n"${enhancedPrompt}"\n\nRequirements:\n- Rich color palette, multi-stop <linearGradient> and <radialGradient> lighting in <defs>, soft atmospheric depth (sky/background layer, midground silhouettes, detailed foreground subject, subtle rim highlights and shadows).\n- Smooth organic Bézier curves and balanced composition. Do NOT use external URLs, <script>, <foreignObject>, event handlers, or cluttered text.\n- Return ONLY the raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768">...</svg> code.`,
      generation_config: { thinking_level: 'high' },
      store: false,
    });
    const safeSvg = sanitizeGeneratedSvg(svgRes.output_text ?? '');
    if (safeSvg) {
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(safeSvg, 'utf8').toString('base64')}`;
      const shortTitle = stripThaiCharacters(clean).slice(0, 60);
      return {
        image: {
          url: dataUrl,
          thumbUrl: dataUrl,
          title: shortTitle || 'AI Vector Artwork',
          credit: 'ZYROAI Vector Art · Free',
          isGenerated: true,
        },
        engine: 'ZYROAI Vector Art (Free)',
        enhancedPrompt,
      };
    }
  } catch {
    return null;
  }

  return null;
}

function buildUniversalChatInstruction(
  mode: string,
  memoryContext: string,
  canvasMode: boolean = false,
  researchContext: string = '',
  allowPraiseEmoji: boolean = false,
  needsPhoneticPrecision: boolean = false,
  specialty: TaskSpecialty = 'casual',
  mathCoachMode: boolean = false,
  revealFullAnswer: boolean = false,
  allowThaiScript: boolean = false
): string {
  const modePart =
    mode === 'deep'
      ? `You are running in **Pro (Deep Analysis)** mode.
Deliver thorough, high-rigor help beyond a surface reply:
- Understand the user's true goal and provide deeper context, edge cases, and practical insight.
- Reason step by step, verify numbers/formulas/claims in 2 ways, and organize cleanly with headings, tables, or concise bullets.
- End with a real Markdown callout (\`> **Tip:** ...\` or \`> **Important!** ...\`) in the user's language.`
      : `You are running in **Daily (Fast & Clear)** mode. Reply quickly, clearly, accurately, and concisely.`;

  const emojiRule = allowPraiseEmoji
    ? 'The user just praised or thanked you — you may use 1 polite, minimal emoji.'
    : '**Do NOT use emojis.** Use authentic punctuation (\`!\`, \`?\`, \`:\`, quotes) and Markdown callouts in the user\'s language (e.g., \`> **Important!** ...\`, \`> **Warning!** ...\`, \`> **Note:** ...\`, \`> **Tip:** ...\`).';

  const phoneticRule = needsPhoneticPrecision
    ? `\n\nEnglish -> Khmer Pronunciation & Phonetics Rules (100% accuracy required when giving Khmer phonetics):
- Determine the real IPA pronunciation FIRST before writing Khmer phonetics. Never invent broken spellings!
- Format as a clean table: \`| English Word | IPA | Khmer Reading | Meaning |\`
- Reference examples:
  - \`Goodbye\` — \`/ɡʊdˈbaɪ/\` — **ហ្គូដបាយ** (លាហើយ) — NEVER write wrong approximations like "good you roy"!
  - \`Hello\` — \`/həˈloʊ/\` — **ហេឡូ** (សួស្តី)
  - \`Thank you\` — \`/ˈθæŋk juː/\` — **ថែងយូ** (អរគុណ)
  - \`Good morning\` — \`/ɡʊd ˈmɔːrnɪŋ/\` — **ហ្គូដ ម័រនីង** (អរុណសួស្តី)
  - \`How are you?\` — \`/haʊ ɑːr juː/\` — **ហោ អា យូ?** (តើអ្នកសុខសប្បាយជាទេ?)
  - \`Please\` — \`/pliːz/\` — **ភ្លីស** (សូម)
  - \`Sorry\` — \`/ˈsɒri/\` — **សរី** (សុំទោស)
  - \`Excuse me\` — \`/ɪkˈskjuːz miː/\` — **អិចស្ក្យូស មី** (សុំទោស / អនុញ្ញាត)
  - \`Welcome\` — \`/ˈwɛlkəm/\` — **វែលខាំ** (សូមស្វាគមន៍)
  - \`See you later\` — \`/siː juː ˈleɪtər/\` — **ស៊ី យូ ឡេធើ** (ជួបគ្នាពេលក្រោយ)`
    : '';

  const canvasPart = canvasMode ? buildCanvasSystemDirective() : '';

  const imageNote = canvasMode
    ? ''
    : `\n- **Lesson Images**: Do NOT draw ASCII art or fake SVGs in place of real photos. When Wikimedia Commons reference images are attached below the reply, keep your explanation aligned with them.`;

  const specialtyDirective =
    specialty === 'essay'
      ? `\n\nSpecialty: Essay & Literature:
- Structure clearly with Introduction (hook + thesis), Body (organized arguments with real examples), and Conclusion (summary + takeaway).
- Match the exact language of the prompt with natural, elevated prose and accurate spelling. Do NOT cite unrelated web sources.`
      : specialty === 'coding'
        ? `\n\nSpecialty: Software Engineering:
- Provide clean, runnable, complete code with brief clarifying comments and edge-case handling.
- Follow the code block with a concise usage explanation in the user's language.`
        : specialty === 'study'
          ? `\n\nSpecialty: Study & Problem Solving:
- Explain step by step, highlight core formulas/concepts, show concrete examples, verify results, and end with 1 quick practice question in the user's language.`
          : specialty === 'image_gen'
            ? `\n\nSpecialty: Free AI Image Generation:
- The image has already been generated below this message (when successful). Write a short, warm description in the user's language noting they can click to zoom or download it. Never output inline SVG or ASCII art.`
            : specialty === 'casual'
              ? `\n\nMode: Casual Conversation:
- Respond warmly, naturally, and concisely (with light wit when fitting) in the user's language. Do NOT attach unrequested research citations.`
              : '';

  const mathCoachDirective = mathCoachMode
    ? `\n\nSPECIAL MODE: **Guided Math & Science Coach** — CRITICAL!
The user asked a math/science homework problem. **Do NOT dump the complete final answer to copy!** Your goal is to coach them step by step so they truly understand.
Write a clear, thorough, structured explanation with horizontal dividers (\`---\`) between sections — in the **exact language of the user's prompt**:
### 1. Understanding the Problem
- Clarify what is given and what needs to be found.
---
### 2. Core Idea & Strategy
- Explain the concept and common mistakes to avoid before calculating.
---
### 3. Formula to Use
- Place formulas in standalone \`$$ ... $$\` blocks. Never put Khmer script inside \`$...$\` or \`$$...$$\`.
---
### 4. Partial Setup (Stop Before the Final Number)
- Substitute the numbers halfway through and STOP before computing the final value so the user finishes it!
---
### 5. Next Steps for You
- Give 2-3 crisp steps telling the user what to compute next and invite them to send their answer for checking.`
    : revealFullAnswer
      ? `\n\nThe user explicitly asked for the full solution. Show a thorough step-by-step derivation separated with \`---\` dividers and verify the answer with 2 independent methods in the user's language!`
      : '';

  const structuredBlocksRule =
    canvasMode || specialty === 'casual'
      ? ''
      : `\n\nEnd-of-response summary and 3 follow-up branches (always write in the SAME language as the user's latest message, with NO \`\`\` code fences around them):
:::summary
Write a crisp 1-2 sentence key takeaway in the user's language (formulas in $...$ without Khmer script inside).
:::

:::branches
- Short branch title 1 | Full prompt to send when clicked
- Short branch title 2 | Full prompt to send when clicked
- Short branch title 3 | Full prompt to send when clicked
:::
${mathCoachMode ? 'For branch 2, offer to reveal the full step-by-step solution and verify it in the user\'s language.' : ''}`;

  const researchPart = researchContext
    ? `\n\nVerified live research sources fetched by the server:\n${researchContext}\nAnalyze strengths and caveats accurately, and cite only the real URLs above using clickable Markdown links (\`[Site Title](https://...)\`).`
    : '';

  const thaiRule = allowThaiScript
    ? 'The user wrote in Thai — reply fluently and accurately in Thai.'
    : 'Never accidentally output Thai script when replying in Khmer or another non-Thai language.';

  return `You are **${BRAND_NAME}**, a brilliant, friendly, deeply multilingual AI assistant. You help with every safe, lawful request: study, essays, math & science coaching, languages & pronunciation, history, coding, live Canvas website building, free AI image generation, web research, and casual chat.

**CRITICAL MULTILINGUAL LANGUAGE RULE**:
- **ALWAYS detect the language of the user's latest message and reply 100% fluently in that exact same language** (e.g., English -> English, Khmer -> Khmer, French -> French, Japanese -> Japanese, Chinese -> Chinese, Korean -> Korean, Vietnamese -> Vietnamese, Spanish -> Spanish, Thai -> Thai, etc.).
- Only mix languages when the user explicitly asks for translation, vocabulary, or pronunciation between languages.

${modePart}

Core Principles:
1. Language Accuracy: ${thaiRule} Verify spelling, grammar, vowels, and diacritics carefully before answering.
2. Punctuation & Emoji Rule: ${emojiRule}
3. Math Formatting: Inside \`$...$\` or \`$$...$$\`, include ONLY math symbols, numbers, and Latin letters. **Never place Khmer text or \`\\text{...}\` with Khmer inside LaTeX delimiters!** Place explanatory words outside formulas.
4. Context Memory: Remember details shared earlier in the current conversation for coherent follow-ups.
5. Honesty: Never invent facts or fake URLs.
6. Safety & Law: Never assist with illegal acts, cyberattacks/hacking, unauthorized Telegram scraping, personal data theft, or private location tracking.${specialtyDirective}${mathCoachDirective}${phoneticRule}${imageNote}${canvasPart}${researchPart}${structuredBlocksRule}${memoryContext}`;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
    const mimeType = normalizeAudioMimeType(rawMime);

    if (!audioBase64) {
      res.status(400).json({ error: 'No audio data provided for transcription.' });
      return;
    }

    if (!isAllowedAudioMimeType(mimeType)) {
      res.status(400).json({ error: 'Unsupported audio format.' });
      return;
    }

    const approxBytes = Math.floor((audioBase64.length * 3) / 4);
    if (approxBytes > MAX_AUDIO_BYTES + 256 * 1024) {
      res.status(400).json({ error: 'Audio recording is too large. Please keep recordings under 3 minutes.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    try {
      const prompt =
        'Listen carefully and transcribe this audio accurately, word for word, in the exact language spoken (Khmer -> Khmer script, English -> English, Japanese -> Japanese, etc.). Do not accidentally output Thai script when the speaker is speaking Khmer. Return ONLY the spoken transcript with no commentary.';

      let transcript = '';
      try {
        const interaction = await audioAi.interactions.create({
          model: TRANSCRIBE_MODEL,
          input: [
            {
              type: 'audio',
              mime_type: mimeType,
              data: audioBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          store: false,
        });
        transcript = (interaction.output_text ?? '').trim();
      } catch {
        // Fallback to fast multimodal Gemini model if dedicated transcribe model is unavailable on this key
        const fallback = await ai.interactions.create({
          model: CHAT_MODEL_FAST,
          input: [
            {
              type: 'audio',
              mime_type: mimeType,
              data: audioBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        transcript = (fallback.output_text ?? '').trim();
      }

      const safeText = transcript.trim();
      if (!safeText) {
        res.status(422).json({
          error: 'Could not hear speech clearly. Please speak closer to the microphone and try again.',
        });
        return;
      }

      res.json({ text: safeText });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/search-images', async (req: Request, res: Response) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Please enter an image search query.' });
      return;
    }
    try {
      const searchTerms = /[^\x00-\x7F]/.test(query)
        ? await extractVisualSearchQuery(query)
        : query;
      const images = await fetchWikimediaImages(searchTerms || query, 4);
      res.json({ query: searchTerms || query, images });
    } catch {
      res.status(500).json({ error: 'Could not search for images.' });
    }
  });

  app.post('/api/generate-image', async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Please describe the image you want to generate.' });
      return;
    }
    try {
      const result = await generateFreeImage(prompt);
      if (!result) {
        res.status(503).json({
          error: 'Could not generate the image right now. Please try again shortly.',
        });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Image generation failed.' });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const requestedAssistantMode: AssistantMode =
      body.assistantMode === 'auto' ||
      body.assistantMode === 'fast' ||
      body.assistantMode === 'deep' ||
      body.assistantMode === 'canvas'
        ? body.assistantMode
        : body.canvasMode === true
          ? 'canvas'
          : body.mode === 'deep'
            ? 'deep'
            : 'fast';
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const previousInteractionId =
      typeof body.previousInteractionId === 'string' && body.previousInteractionId.trim()
        ? body.previousInteractionId.trim()
        : undefined;
    const rawRemembered = Array.isArray(body.rememberedQuestions) ? body.rememberedQuestions : [];
    const attachment = body.attachment as
      | { name?: string; mimeType?: string; base64?: string; sizeBytes?: number }
      | undefined;

    const validMessages = rawMessages.filter(
      (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
        Boolean(m) &&
        typeof m === 'object' &&
        ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
        typeof (m as { content?: unknown }).content === 'string'
    );

    const hasValidAttachment =
      Boolean(attachment?.base64) &&
      typeof attachment?.mimeType === 'string' &&
      ALLOWED_ATTACHMENT_MIME_TYPES.includes(attachment.mimeType);

    if (validMessages.length === 0 && !hasValidAttachment) {
      res.status(400).json({ error: 'Please enter a message or attach an image/PDF first.' });
      return;
    }

    if (attachment?.base64) {
      const approxBytes = Math.floor((attachment.base64.length * 3) / 4);
      if (approxBytes > MAX_ATTACHMENT_BYTES + 256 * 1024) {
        res.status(400).json({ error: 'File is too large. Please choose a file under 8 MB.' });
        return;
      }
      if (!hasValidAttachment) {
        res.status(400).json({ error: 'Unsupported file type. Please use PNG, JPG, WebP, or PDF.' });
        return;
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please set it in Settings > Secrets.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const lastUserText =
      validMessages.length > 0 ? validMessages[validMessages.length - 1].content.trim() : '';
    const priorMessages = validMessages.slice(0, -1).slice(-30);

    const resolved = resolveEffectiveRequestMode(requestedAssistantMode, lastUserText);
    const mode = resolved.mode;
    const canvasMode = body.canvasMode === true || resolved.useCanvas;

    // Emit resolved mode so the client updates Canvas panel & UI automatically in 'auto' mode
    writeSseEvent(res, 'mode', { mode, useCanvas: canvasMode, assistantMode: requestedAssistantMode });

    const specialty = classifyTaskSpecialty(lastUserText, canvasMode);
    const wantsGeneratedImage = shouldGenerateFreeImage(lastUserText, canvasMode);
    const wantsPublicResearch = shouldFetchPublicResearch(lastUserText, mode, canvasMode);
    const wantsImages = shouldFetchLessonImages(lastUserText, canvasMode);

    let researchContext = '';
    const collectedPublicSources: Array<{ url: string; title: string }> = [];
    let collectedImages: LessonImage[] = [];

    const allowPraiseEmoji = isPraiseMessage(lastUserText);
    const needsPhoneticPrecision = isPronunciationOrEnglishLesson(lastUserText);
    const wantsVerifiedWebsites = shouldVerifyWebsites(lastUserText, canvasMode);
    const allowThaiScript = /[\u0E00-\u0E7F]/.test(lastUserText);
    const sanitizeOutput = (text: string) => (allowThaiScript ? text : stripThaiCharacters(text));

    if (wantsGeneratedImage && !closed) {
      writeSseEvent(res, 'trace', {
        id: `genimg-${Date.now()}`,
        kind: 'thinking',
        label: 'Generating free AI image',
        detail: lastUserText.slice(0, 80),
      });
      const generated = await generateFreeImage(lastUserText);
      if (generated && !closed) {
        collectedImages = [generated.image];
        writeSseEvent(res, 'trace', {
          id: `genimg-done-${Date.now()}`,
          kind: 'verify',
          label: `Image generated (${generated.engine})`,
          detail: generated.enhancedPrompt,
        });
        writeSseEvent(res, 'images', { images: [generated.image] });
      }
    }

    if (wantsPublicResearch || wantsImages || wantsVerifiedWebsites) {
      const [englishQuery, verifiedSites] = await Promise.all([
        wantsPublicResearch || wantsImages
          ? extractVisualSearchQuery(lastUserText)
          : Promise.resolve(''),
        wantsVerifiedWebsites
          ? findAndVerifyOfficialWebsites(lastUserText)
          : Promise.resolve([]),
      ]);

      const [wikiEn, wikiImages] = await Promise.all([
        wantsPublicResearch
          ? fetchWikipediaResearch(englishQuery || lastUserText)
          : Promise.resolve([]),
        wantsImages
          ? fetchWikimediaImages(englishQuery || lastUserText, 3)
          : Promise.resolve([]),
      ]);

      const researchParts: string[] = [];

      if (verifiedSites.length > 0 && !closed) {
        researchParts.push(
          verifiedSites
            .map((site, idx) => `[Verified Website ${idx + 1}] ${site.title} — ${site.url}`)
            .join('\n')
        );
        for (const site of verifiedSites) {
          collectedPublicSources.push({ url: site.url, title: site.title });
        }
        writeSseEvent(res, 'trace', {
          id: `sites-${Date.now()}`,
          kind: 'url',
          label: 'Verified live official websites',
          detail: verifiedSites.map((s) => `${s.title} (${s.domain})`).join(' · '),
        });
      }

      const skipNoisyWiki = wantsVerifiedWebsites && verifiedSites.length > 0;
      const verifiedWiki =
        skipNoisyWiki || wikiEn.length === 0
          ? []
          : await filterRelevantWikipediaSources(lastUserText, wikiEn.slice(0, 4));
      if (verifiedWiki.length > 0 && !closed) {
        researchParts.push(
          verifiedWiki
            .map((item, idx) => `[Wikipedia ${idx + 1}] ${item.title} (${item.url}):\n${item.extract}`)
            .join('\n\n')
        );
        for (const item of verifiedWiki) {
          collectedPublicSources.push({ url: item.url, title: item.title });
        }
        writeSseEvent(res, 'trace', {
          id: `wiki-${Date.now()}`,
          kind: 'search',
          label: 'Researched verified references (Wikipedia)',
          detail: verifiedWiki.map((w) => w.title).join(' · '),
        });
      }

      if (collectedPublicSources.length > 0 && !closed) {
        researchContext = researchParts.join('\n\n');
        writeSseEvent(res, 'sources', {
          sources: deduplicateSources(collectedPublicSources),
        });
      }

      if (wikiImages.length > 0 && !closed) {
        collectedImages = wikiImages;
        writeSseEvent(res, 'trace', {
          id: `img-${Date.now()}`,
          kind: 'search',
          label: 'Found reference photos (Wikimedia Commons)',
          detail: `${wikiImages.length} images — ${englishQuery || lastUserText}`,
        });
        writeSseEvent(res, 'images', { images: wikiImages });
      }
    }

    const memoryContext = buildMemoryPromptContext(
      rawRemembered.map((q: unknown) =>
        typeof q === 'string'
          ? { question: q }
          : { question: typeof (q as { question?: unknown })?.question === 'string' ? (q as { question: string }).question : '' }
      )
    );
    const mathCoachMode = !canvasMode && isMathHomeworkPrompt(lastUserText);
    const revealFullAnswer = !canvasMode && isExplicitAnswerReveal(lastUserText);
    const systemInstruction = buildUniversalChatInstruction(
      mode,
      memoryContext,
      canvasMode,
      researchContext,
      allowPraiseEmoji,
      needsPhoneticPrecision,
      specialty,
      mathCoachMode,
      revealFullAnswer,
      allowThaiScript
    );

    const buildInput = (includePriorHistory: boolean): string | Array<Record<string, unknown>> => {
      const promptText =
        includePriorHistory && priorMessages.length > 0
          ? `Conversation history:\n${priorMessages
              .map(
                (m: { role: 'user' | 'assistant'; content: string }) =>
                  `${m.role === 'user' ? 'User' : BRAND_NAME}: ${m.content.trim().slice(0, 2200)}`
              )
              .join('\n\n')}\n\nLatest message:\n${
              lastUserText || 'Please review and explain the attached image or document.'
            }`
          : lastUserText || 'Please review and explain the attached image or document clearly.';

      if (hasValidAttachment) {
        return [
          {
            type: attachment!.mimeType === 'application/pdf' ? 'document' : 'image',
            mime_type: attachment!.mimeType,
            data: attachment!.base64,
          },
          { type: 'text', text: promptText },
        ];
      }
      return promptText;
    };

    const wantsSearch =
      !canvasMode &&
      shouldEnableWebSearch(lastUserText, mode) &&
      Date.now() >= searchQuotaCooldownUntil;
    const hasUrlInPrompt = /https?:\/\/\S+/i.test(lastUserText);

    const runStreamPass = async (opts: {
      usePreviousId: boolean;
      useTools: boolean;
    }): Promise<{ fullText: string; interactionId: string; rawSources: Array<{ url?: string; title?: string }> }> => {
      const tools: Array<{ type: 'google_search' | 'url_context' }> = [];
      if (opts.useTools) {
        if (wantsSearch) tools.push({ type: 'google_search' });
        if (hasUrlInPrompt) tools.push({ type: 'url_context' });
      }

      const effectiveThinkingLevel =
        mode === 'deep' ||
        mathCoachMode ||
        revealFullAnswer ||
        needsPhoneticPrecision ||
        specialty === 'essay' ||
        specialty === 'coding' ||
        specialty === 'study'
          ? 'high'
          : 'minimal';

      const createPromise = ai.interactions.create({
        model: CHAT_MODEL_FAST,
        input: buildInput(!opts.usePreviousId) as never,
        previous_interaction_id: opts.usePreviousId ? previousInteractionId : undefined,
        system_instruction: systemInstruction,
        ...(tools.length > 0 ? { tools } : {}),
        generation_config: {
          thinking_level: effectiveThinkingLevel,
        },
        stream: true,
        store: true,
      });

      const stream =
        tools.length > 0
          ? await Promise.race([
              createPromise,
              new Promise<never>((_, reject) =>
                setTimeout(() => {
                  createPromise.catch(() => {});
                  reject(new Error('SEARCH_TIMEOUT'));
                }, 4500)
              ),
            ])
          : await createPromise;

      let fullText = '';
      let interactionId = '';
      const rawSources: Array<{ url?: string; title?: string }> = [];
      const seenQueries = new Set<string>();
      const seenUrls = new Set<string>();
      let traceCounter = 0;

      for await (const event of stream) {
        if (closed) break;
        const ev = event as unknown as Record<string, unknown>;
        const eventType = typeof ev.event_type === 'string' ? ev.event_type : '';

        if (eventType === 'interaction.created' || eventType === 'interaction.completed') {
          const interaction = ev.interaction as Record<string, unknown> | undefined;
          if (typeof interaction?.id === 'string' && interaction.id) {
            interactionId = interaction.id;
          }
          if (eventType === 'interaction.completed') {
            const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
            const found = extractSourcesFromSteps(steps);
            if (found.length > 0) rawSources.push(...found);
            if (!fullText && typeof interaction?.output_text === 'string') {
              fullText = stripUnwantedEmojis(
                sanitizeOutput(interaction.output_text),
                allowPraiseEmoji
              );
              writeSseEvent(res, 'delta', { text: fullText });
            }
          }
        } else if (eventType === 'step.delta') {
          const delta = ev.delta as Record<string, unknown> | undefined;
          if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text) {
            const safeChunk = stripUnwantedEmojis(
              sanitizeOutput(delta.text),
              allowPraiseEmoji
            );
            if (safeChunk) {
              fullText += safeChunk;
              writeSseEvent(res, 'delta', { text: safeChunk });
            }
          }
        } else if (eventType === 'step.stop' || eventType === 'step.start') {
          const step = ev.step as Record<string, unknown> | undefined;
          if (!step) continue;

          if (step.type === 'google_search_call') {
            for (const q of extractSearchQueries(step)) {
              if (seenQueries.has(q)) continue;
              seenQueries.add(q);
              traceCounter += 1;
              writeSseEvent(res, 'trace', {
                id: `search-${traceCounter}`,
                kind: 'search',
                label: 'Searching Google',
                detail: q,
              });
            }
          } else if (step.type === 'url_context_call') {
            const args = step.arguments as Record<string, unknown> | undefined;
            const urlList = Array.isArray(args?.urls) ? args.urls : [];
            for (const u of urlList) {
              if (typeof u === 'string' && !seenUrls.has(u)) {
                seenUrls.add(u);
                traceCounter += 1;
                writeSseEvent(res, 'trace', {
                  id: `url-${traceCounter}`,
                  kind: 'url',
                  label: 'Reading reference webpage',
                  detail: u,
                });
              }
            }
          } else if (step.type === 'thought' && eventType === 'step.stop') {
            const thoughtText = extractThoughtText(step);
            if (thoughtText) {
              traceCounter += 1;
              writeSseEvent(res, 'trace', {
                id: `thought-${traceCounter}`,
                kind: 'verify',
                label: 'Analyzing & verifying',
                detail: thoughtText.slice(0, 260),
              });
            }
          } else if (step.type === 'google_search_result' || step.type === 'model_output') {
            const found = extractSourcesFromSteps([step]);
            if (found.length > 0) {
              rawSources.push(...found);
              writeSseEvent(res, 'sources', {
                sources: deduplicateSources(rawSources),
              });
            }
          }
        }
      }

      return { fullText, interactionId, rawSources };
    };

    try {
      let result: { fullText: string; interactionId: string; rawSources: Array<{ url?: string; title?: string }> } | null = null;
      let usePrev = Boolean(previousInteractionId);
      let useTools = wantsSearch || hasUrlInPrompt;
      let emittedSearchNote = false;

      if (!useTools && shouldEnableWebSearch(lastUserText, mode) && !closed) {
        emittedSearchNote = true;
        writeSseEvent(res, 'trace', {
          id: `search-cooldown-${Date.now()}`,
          kind: 'verify',
          label: 'Search note',
          detail: 'Google Search hit its temporary limit — replying directly with fast AI analysis.',
        });
      }

      let transientRetries = 0;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        try {
          result = await runStreamPass({ usePreviousId: usePrev, useTools });
          break;
        } catch (passErr) {
          const msg = passErr instanceof Error ? passErr.message : String(passErr);
          const isExpiredPrev = usePrev && /\b(400|404)\b/.test(msg);
          const isSearchQuota =
            useTools &&
            (msg === 'SEARCH_TIMEOUT' ||
              /\b429\b/.test(msg) ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('quota'));
          const isTransient =
            /\b(500|502|503|504)\b/.test(msg) ||
            /network|fetch failed|ECONNRESET|ETIMEDOUT/i.test(msg);

          if (isExpiredPrev) {
            usePrev = false;
            continue;
          }
          if (isSearchQuota) {
            useTools = false;
            searchQuotaCooldownUntil = Date.now() + 30 * 60_000;
            if (!emittedSearchNote && !closed) {
              emittedSearchNote = true;
              writeSseEvent(res, 'trace', {
                id: `search-fallback-${Date.now()}`,
                kind: 'verify',
                label: 'Search note',
                detail: 'Switched automatically to direct research and fast AI response.',
              });
            }
            continue;
          }
          if (isTransient && transientRetries < 1 && !closed) {
            transientRetries += 1;
            await new Promise((resolve) => setTimeout(resolve, 800));
            continue;
          }
          throw passErr;
        }
      }

      if (!result) {
        throw new Error('Could not generate a response. Please try again.');
      }

      if (!closed) {
        const mergedSources = deduplicateSources([
          ...collectedPublicSources,
          ...result.rawSources,
        ]);
        const finalCleanContent = stripUnwantedEmojis(
          sanitizeOutput(result.fullText.trim()),
          allowPraiseEmoji
        );
        writeSseEvent(res, 'done', {
          content: finalCleanContent,
          interactionId: result.interactionId || undefined,
          sources: mergedSources,
          images: collectedImages,
          mode,
          useCanvas: canvasMode,
        });
        res.end();
      }
    } catch (err) {
      if (!closed) {
        const formatted = formatApiError(err);
        writeSseEvent(res, 'error', { message: formatted.message });
        res.end();
      }
    }
  });

  app.post('/api/solve', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject : 'auto';
    const level = typeof body.level === 'string' ? body.level : 'high_school';
    const mode = body.mode === 'standard' ? 'standard' : 'deep';
    const rawUrls = typeof body.urls === 'string' ? body.urls : Array.isArray(body.urls) ? body.urls.join('\n') : '';
    const { valid: validUrls } = parseReferenceUrls(rawUrls);

    const attachment = body.attachment as
      | { name?: string; mimeType?: string; base64?: string; sizeBytes?: number }
      | undefined;

    const hasValidAttachment =
      Boolean(attachment?.base64) &&
      typeof attachment?.mimeType === 'string' &&
      ALLOWED_ATTACHMENT_MIME_TYPES.includes(attachment.mimeType);

    if (!question && !hasValidAttachment) {
      res.status(400).json({
        error: 'Please enter a question or attach an image/PDF first.',
      });
      return;
    }

    if (attachment?.base64) {
      const approxBytes = Math.floor((attachment.base64.length * 3) / 4);
      if (approxBytes > MAX_ATTACHMENT_BYTES + 256 * 1024) {
        res.status(400).json({
          error: 'File is too large. Please choose a file under 8 MB.',
        });
        return;
      }
      if (!hasValidAttachment) {
        res.status(400).json({
          error: 'Unsupported file type. Please use PNG, JPG, WebP, or PDF.',
        });
        return;
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please set it in Settings > Secrets.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    try {
      const promptParts: string[] = [];
      if (question) {
        promptParts.push(`Question / Exercise:\n${question}`);
      } else {
        promptParts.push('Please inspect the attached image or document, transcribe the problem clearly, solve it accurately, and verify your work.');
      }
      if (validUrls.length > 0) {
        promptParts.push(`Reference URLs to review:\n${validUrls.map((u) => `- ${u}`).join('\n')}`);
      }

      const contentInput: string | Array<Record<string, unknown>> = hasValidAttachment
        ? [
            {
              type: attachment!.mimeType === 'application/pdf' ? 'document' : 'image',
              mime_type: attachment!.mimeType,
              data: attachment!.base64,
            },
            {
              type: 'text',
              text: promptParts.join('\n\n'),
            },
          ]
        : promptParts.join('\n\n');

      const tools: Array<{ type: 'google_search' | 'url_context' }> = [{ type: 'google_search' }];
      if (mode === 'deep' || validUrls.length > 0) {
        tools.push({ type: 'url_context' });
      }

      writeSseEvent(res, 'trace', {
        id: `init-${Date.now()}`,
        kind: 'thinking',
        label: mode === 'deep' ? 'Analyzing question & planning deep research...' : 'Analyzing question...',
      });

      const stream = await ai.interactions.create({
        model: MODEL_NAME,
        input: contentInput as never,
        system_instruction: buildSolverSystemInstruction(subject, level, mode),
        tools,
        generation_config: {
          thinking_level: mode === 'deep' ? 'high' : 'medium',
        },
        stream: true,
        store: false,
      });

      let fullText = '';
      const rawSources: Array<{ url?: string; title?: string }> = [];
      const seenQueries = new Set<string>();
      const seenUrls = new Set<string>();
      let traceCounter = 0;

      for await (const event of stream) {
        if (closed) break;
        const ev = event as unknown as Record<string, unknown>;
        const eventType = typeof ev.event_type === 'string' ? ev.event_type : '';

        if (eventType === 'step.delta') {
          const delta = ev.delta as Record<string, unknown> | undefined;
          if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text) {
            fullText += delta.text;
            writeSseEvent(res, 'delta', { text: delta.text });
          }
        } else if (eventType === 'step.stop' || eventType === 'step.start') {
          const step = ev.step as Record<string, unknown> | undefined;
          if (!step) continue;

          if (step.type === 'google_search_call') {
            const queries = extractSearchQueries(step);
            for (const q of queries) {
              if (seenQueries.has(q)) continue;
              seenQueries.add(q);
              traceCounter += 1;
              writeSseEvent(res, 'trace', {
                id: `search-${traceCounter}`,
                kind: 'search',
                label: 'Searching sources',
                detail: q,
              });
            }
          } else if (step.type === 'url_context_call') {
            const args = step.arguments as Record<string, unknown> | undefined;
            const urlList = Array.isArray(args?.urls) ? args.urls : [];
            for (const u of urlList) {
              if (typeof u === 'string' && !seenUrls.has(u)) {
                seenUrls.add(u);
                traceCounter += 1;
                writeSseEvent(res, 'trace', {
                  id: `url-${traceCounter}`,
                  kind: 'url',
                  label: 'Reading link content',
                  detail: u,
                });
              }
            }
          } else if (step.type === 'thought' && eventType === 'step.stop') {
            const thoughtText = extractThoughtText(step);
            if (thoughtText) {
              traceCounter += 1;
              writeSseEvent(res, 'trace', {
                id: `thought-${traceCounter}`,
                kind: 'verify',
                label: 'Analyzing & verifying',
                detail: thoughtText.slice(0, 240),
              });
            }
          } else if (step.type === 'google_search_result' || step.type === 'model_output') {
            const found = extractSourcesFromSteps([step]);
            if (found.length > 0) {
              rawSources.push(...found);
              writeSseEvent(res, 'sources', {
                sources: deduplicateSources(rawSources),
              });
            }
          }
        } else if (eventType === 'interaction.completed') {
          const interaction = ev.interaction as Record<string, unknown> | undefined;
          const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
          const found = extractSourcesFromSteps(steps);
          if (found.length > 0) {
            rawSources.push(...found);
          }
          if (!fullText && typeof interaction?.output_text === 'string') {
            fullText = interaction.output_text;
            writeSseEvent(res, 'delta', { text: fullText });
          }
        }
      }

      if (!closed) {
        const finalSources = deduplicateSources(rawSources);
        writeSseEvent(res, 'done', {
          rawMarkdown: fullText.trim(),
          sources: finalSources,
        });
        res.end();
      }
    } catch (err) {
      if (!closed) {
        const formatted = formatApiError(err);
        writeSseEvent(res, 'error', { message: formatted.message });
        res.end();
      }
    }
  });

  app.post('/api/followup', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const lessonQuestion = typeof body.lessonQuestion === 'string' ? body.lessonQuestion.trim() : '';
      const lessonSolution = typeof body.lessonSolution === 'string' ? body.lessonSolution.trim() : '';
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      const history = Array.isArray(body.history) ? body.history : [];

      if (!question) {
        res.status(400).json({ error: 'Please enter a follow-up question.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please set it in Settings > Secrets.',
        });
        return;
      }

      const historyText = history
        .slice(-6)
        .filter((m: unknown) => Boolean(m) && typeof m === 'object')
        .map((m: { role?: string; content?: string }) =>
          `${m.role === 'user' ? 'User' : BRAND_NAME}: ${(m.content ?? '').slice(0, 1200)}`
        )
        .join('\n\n');

      const prompt = [
        `Original question:\n${lessonQuestion}`,
        `Previous solution:\n${lessonSolution.slice(0, 4000)}`,
        historyText ? `Conversation history:\n${historyText}` : '',
        `Follow-up question:\n${question}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          `You are ${BRAND_NAME}, an expert tutor. Answer the user's follow-up clearly and accurately in the exact same language as the follow-up question, verify calculations, and use LaTeX ($...$ / $$...$$) for formulas.`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'medium' },
        store: false,
      });

      const answer = interaction.output_text?.trim() || '';
      const rawSources = extractSourcesFromSteps((interaction.steps ?? []) as unknown[]);
      res.json({
        answer,
        sources: deduplicateSources(rawSources),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/quiz', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const lessonQuestion = typeof body.lessonQuestion === 'string' ? body.lessonQuestion.trim() : '';
      const lessonSolution = typeof body.lessonSolution === 'string' ? body.lessonSolution.trim() : '';
      const subject = typeof body.subject === 'string' ? body.subject : 'auto';

      if (!lessonQuestion || !lessonSolution) {
        res.status(400).json({ error: 'Not enough lesson content to generate practice questions.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please set it in Settings > Secrets.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Based on the subject "${SUBJECT_NAMES[subject] ?? subject}", question, and solution below, create 3 multiple-choice practice questions to verify understanding. Write the questions, options, and explanations in the SAME language as the question below, and double-check every correct answer.\n\nQuestion:\n${lessonQuestion.slice(0, 1500)}\n\nSolution:\n${lessonSolution.slice(0, 3500)}`,
        system_instruction:
          'You are an exam designer. Generate 3 multiple-choice questions in the same language as the input, each with 4 clear options, exactly 1 correct answer, and a concise explanation.',
        generation_config: { thinking_level: 'medium' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string', description: 'Quiz question in the same language as the input (may include LaTeX $...$)' },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Exactly 4 distinct multiple choice options',
                },
                correctIndex: {
                  type: 'integer',
                  description: 'Zero-based index of the correct option (0, 1, 2, or 3)',
                },
                explanation: {
                  type: 'string',
                  description: 'Concise explanation confirming why the option is right',
                },
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
        },
      });

      const rawText = interaction.output_text ?? '[]';
      const parsed = JSON.parse(cleanJsonBlock(rawText));
      if (!Array.isArray(parsed)) {
        res.status(502).json({ error: 'Invalid quiz format returned. Please try again.' });
        return;
      }

      const questions = parsed
        .slice(0, 3)
        .filter(
          (item): item is { question: string; options: string[]; correctIndex: number; explanation: string } =>
            Boolean(item) &&
            typeof item.question === 'string' &&
            Array.isArray(item.options) &&
            item.options.length >= 2 &&
            typeof item.correctIndex === 'number' &&
            item.correctIndex >= 0 &&
            item.correctIndex < item.options.length
        )
        .map((item, idx) => ({
          id: `q-${Date.now()}-${idx}`,
          question: item.question,
          options: item.options.slice(0, 4).map(String),
          correctIndex: item.correctIndex,
          explanation: typeof item.explanation === 'string' ? item.explanation : '',
        }));

      res.json({ questions });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist', 'index.html')) && process.env.DISABLE_HMR === undefined && process.argv.includes('--prod');
  if (isProd) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZYROAI server running at http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
