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
  filterSafeImageResults,
  isLogoDesignPrompt,
  isSimpleGreeting,
  isWebsiteBuildPrompt,
  resolveChatModelTier,
  resolveEffectiveRequestMode,
  resolveThinkingLevel,
  shouldDrawPaperDiagram,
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
  formatSecurityApisContext,
  parsePublicApisSecurityMarkdown,
  PUBLIC_APIS_RAW_README_URL,
  PUBLIC_APIS_REPO_URL,
  selectRelevantSecurityApis,
  type PublicApiSecurityEntry,
} from './src/utils/securityKnowledge.ts';
import {
  isAllowedAudioMimeType,
  MAX_AUDIO_BYTES,
  normalizeAudioMimeType,
} from './src/utils/audioHelper.ts';
import {
  buildRightTriangleInfographicSvg,
  parseRightTriangleSpec,
} from './src/utils/geometryMath.ts';
import crypto from 'crypto';
import { verifyMarkdownCodeBlocks } from './src/utils/codeVerify.ts';
import {
  canUseAssistantMode,
  capThinkingLevelForTier,
  getPlanById,
  isAdminEmail,
  isProActive,
  isValidEmail,
  normalizeEmail,
  PRO_BENEFITS_EN,
  PRO_PLANS,
} from './src/utils/plans.ts';
import {
  createKhqrPayment,
  KhqrApiError,
  resolveExpectedLivemode,
  retrieveKhqrPayment,
} from './src/server/khqrpay.ts';
import { createDefaultPaymentStore, toPublicUser } from './src/server/paymentStore.ts';
import { createKhqrWebhookHandler } from './src/server/khqrWebhook.ts';
import { getApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import {
  buildRobotsTxt,
  buildSitemapXml,
  injectAbsoluteSeoUrls,
  resolveSiteOrigin,
} from './src/utils/seo.ts';
import { resolveImageDimensions } from './src/utils/websitePreview.ts';

const BRAND_NAME = 'ZYROAI';
const WIKI_USER_AGENT = 'ZYROAI-Assistant/1.0 (https://aistudio.google.com)';

// Cached live defensive API entries from github.com/public-apis/public-apis (6h TTL)
const PUBLIC_APIS_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let cachedPublicApiEntries: PublicApiSecurityEntry[] = [];
let cachedPublicApiFetchedAt = 0;

async function fetchPublicApisSecurityEntries(): Promise<PublicApiSecurityEntry[]> {
  const now = Date.now();
  if (cachedPublicApiEntries.length > 0 && now - cachedPublicApiFetchedAt < PUBLIC_APIS_CACHE_TTL_MS) {
    return cachedPublicApiEntries;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);
  try {
    const res = await fetch(PUBLIC_APIS_RAW_README_URL, {
      headers: { 'User-Agent': WIKI_USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return cachedPublicApiEntries;
    const text = await res.text();
    const parsed = parsePublicApisSecurityMarkdown(text);
    if (parsed.length > 0) {
      cachedPublicApiEntries = parsed;
      cachedPublicApiFetchedAt = now;
    }
    return cachedPublicApiEntries;
  } catch {
    return cachedPublicApiEntries;
  } finally {
    clearTimeout(timer);
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.join(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
    return typeof raw.projectId === 'string' && raw.projectId.trim()
      ? raw.projectId.trim()
      : null;
  } catch {
    return null;
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const firebaseAdminApp = FIREBASE_PROJECT_ID
  ? getApps().length
    ? getApp()
    : initializeAdminApp({ projectId: FIREBASE_PROJECT_ID })
  : null;

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';
const PRO_MODEL_NAME = (process.env.PRO_MODEL_NAME ?? '').trim();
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

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise
      .then((value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

async function extractVisualSearchQuery(userText: string): Promise<string> {
  const clean = (userText ?? '').trim();
  if (!clean) return '';
  try {
    const req = ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `Convert this multilingual user request into ONE short, precise English encyclopedia/photo search query (2 to 5 words max, nouns only, no filler words). Return ONLY the plain English query string.\n\nRequest: ${clean.slice(0, 260)}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });
    const res = await withTimeout(req, 1500, null);
    if (!res) return clean.slice(0, 60);
    const out = (res.output_text ?? '')
      .replace(/["'`\n\r]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64);
    return out || clean.slice(0, 60);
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
  const timeout = setTimeout(() => controller.abort(), 2200);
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
    const timeout = setTimeout(() => controller.abort(), 2400);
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

async function generatePaperDiagram(
  userPrompt: string,
  hideFinalAnswer: boolean = false
): Promise<{
  image: LessonImage;
  engine: string;
  description: string;
} | null> {
  const clean = (userPrompt ?? '').trim();
  if (!clean) return null;

  // 1. Deterministic sub-pixel exact engine for right triangles & Pythagorean theorem
  const exactRightTriangle = parseRightTriangleSpec(clean, hideFinalAnswer);
  if (exactRightTriangle) {
    const rawSvg = buildRightTriangleInfographicSvg(exactRightTriangle);
    const safeSvg = sanitizeGeneratedSvg(rawSvg);
    if (safeSvg) {
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(safeSvg, 'utf8').toString('base64')}`;
      const [topV, cornerV, rightV] = exactRightTriangle.vertices;
      return {
        image: {
          url: dataUrl,
          thumbUrl: dataUrl,
          title: `Right Triangle ${topV}${rightV}${cornerV} — Pythagorean Theorem`,
          credit: 'ZYROAI Exact Math Infographic · Free',
          isGenerated: true,
        },
        engine: 'ZYROAI Exact Math Infographic (Free)',
        description: `Mathematically scaled right triangle ${topV}${rightV}${cornerV} with 90° angle at ${cornerV}${
          exactRightTriangle.showWorkedCalculation ? ' and verified Pythagorean calculation.' : ' (coach mode — final answer hidden).'
        }`,
      };
    }
  }

  // 2. Upgraded scientific & geometry SVG illustrator (all shapes, 3D solids, physics, circuits, waves)
  let spec = clean;
  try {
    const res = await ai.interactions.create({
      model: CHAT_MODEL_FAST,
      input: `You are an advanced educational diagram and scientific illustration planner. Extract a mathematically & scientifically exact plain-English specification from this request. Include:
- Exact subject & figure type (triangle, circle, polygon, 3D shape, free-body force diagram, motion graph, electric circuit, wave, optics/lens, mechanics).
- All vertices, exact given side lengths/angles/values (NEVER alter given values, NEVER invent missing numbers!), right-angle markers (90°), equal-side ticks, directional arrows for physics forces/current/velocity/rays, and key formula if relevant.
- Unknown values to solve should be marked "?" or "x".${
        hideFinalAnswer
          ? ' CRITICAL: Do NOT compute or include the final numeric answer to any unknown.'
          : ''
      }
If the prompt has a mathematical contradiction (e.g., invalid triangle sides) or insufficient info, state "NEEDS_CLARIFICATION: <reason>".
Keep it concise (under 100 words).\n\nRequest: ${clean.slice(0, 650)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    const out = (res.output_text ?? '').trim();
    if (/^NEEDS_CLARIFICATION:/i.test(out)) return null;
    if (out.length >= 8) spec = out.slice(0, 650);
  } catch {
    spec = clean.slice(0, 420);
  }

  try {
    const svgRes = await ai.interactions.create({
      model: MODEL_NAME,
      input: `You are an advanced educational diagram, map, and scientific illustration AI.
Priority: MATHEMATICAL, GEOGRAPHIC & SCIENTIFIC ACCURACY FIRST, visual beauty second!
Create ONE crisp, high-resolution SVG infographic (viewBox="0 0 1024 768") for this specification:
"${spec}"

Strict visual & scientific design requirements:
1. Clean airy white & light-blue educational infographic backdrop:
   - Rounded light-blue sky gradient background (#E0F2FE → #F0F9FF → #DBEAFE, rx="28") with soft white glow and subtle light-blue grid pattern (<pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"> with thin #93C5FD opacity 0.25 lines) inside a rounded frame (x="20" y="20" width="984" height="728" rx="22").
   - Clean crisp title at top-left (x="52" y="64", bold navy #1E3A8A).
2. Left/main drawing zone (x=[80..540] if formula/legend card on right, or centered x=[120..904] for wide maps/circuits/waves/graphs):
   - Compute accurate proportional (x, y) pixel coordinates. Verify every angle, perpendicular corner, tangent, force arrow direction, route path, circuit loop, and wave period mathematically BEFORE emitting SVG!
   - **Maps, Roadmaps, Campus/Site Maps & Architecture Diagrams**: include a crisp North compass rose (top-right inside frame) when geographic/spatial, clear color-coded zones/buildings/nodes with rounded corners and soft shadows, directional route arrows with <marker> arrowheads, clean spacing between boxes so NO text ever touches a border or line, and a compact Legend card!
   - Geometry shapes: bold royal-blue edges (#1D4ED8, stroke-width="5.5"), soft sky fill (#BFDBFE fill-opacity="0.35"), dark navy vertex dots (r="7.5" with white stroke), crisp green square corner marker for 90° angles, amber angle arcs, crimson (#E11D48) side/unknown labels placed strictly outside midpoints with ZERO overlap.
   - Physics & science illustrations: crisp standard textbook symbols (battery, resistor zigzag, bulb, switch, ammeter; arrows with proper <marker> arrowheads for forces F, mg, N, f, velocity v, acceleration a, light rays; clean labeled crest/trough/wavelength/amplitude for waves).
   - 3D shapes (cube, cylinder, cone, pyramid, prism, sphere): accurate perspective with dashed hidden back edges.
3. Optional right-hand frosted white/sky cards (with crisp royal-blue header tab #2563EB→#1E3A8A) displaying the relevant FORMULA, LEGEND, or KEY DEFINITIONS cleanly when helpful.
4. Labels strictly ASCII letters, numbers, standard math/physics symbols (², ³, √, π, θ, Ω, °, =, ?, →, cm, m, km, N, V, A, Hz, s) — NO Khmer script inside SVG so fonts render crisply across every device (Khmer explanations appear right below in HTML).
5. Strict accuracy rules:
   - NEVER draw incorrect angles or distorted shapes.
   - NEVER randomly place overlapping labels.
   - NEVER change given numerical values or invent missing values.
   - ${
        hideFinalAnswer
          ? 'HOMEWORK COACH RULE: Do NOT reveal the solved final numeric answer anywhere in the SVG! Show only the given values, formula, and "?" for unknowns.'
          : 'Label all relevant components, directions, formulas, and verified values clearly.'
      }
6. Security: NO <script>, NO <foreignObject>, NO external URLs, NO event handlers.
7. Return ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768">...</svg> code.`,
      generation_config: { thinking_level: 'medium' },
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
          title: shortTitle || 'Educational Diagram',
          credit: 'ZYROAI Science & Math Studio · Free',
          isGenerated: true,
        },
        engine: 'ZYROAI Science & Math Studio (Free)',
        description: spec,
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function generateVectorLogo(userPrompt: string): Promise<{
  image: LessonImage;
  engine: string;
  enhancedPrompt: string;
} | null> {
  const clean = (userPrompt ?? '').trim();
  if (!clean) return null;

  let logoBrief = clean;
  try {
    const res = await ai.interactions.create({
      model: MODEL_NAME,
      input: `You are a senior brand identity director. Translate this logo request (which may be in Khmer, English, or another language) into a LITERAL, crystal-clear English brand design brief (under 75 words).\n\nSTRICT RULES:\n- Understand industry terms accurately (for example: Khmer "បេតុងសម័យ" = "modern concrete / structural cement construction", "ក្រុមហ៊ុន" = "company", "ហាងកាហ្វេ" = "coffee shop", "អចលនទ្រព្យ" = "real estate", "បច្ចេកវិទ្យា" = "technology").\n- Describe 2-3 literal, concrete geometric visual symbols that DIRECTLY represent that exact industry.\n- STRICTLY FORBID animals, goats, faces, mascots, or unrelated objects unless the user explicitly asked for an animal!\n- Suggest a refined 2-3 color studio palette and include any exact brand name ONLY if the user provided one.\nReturn ONLY the concise design brief.\n\nRequest: ${clean.slice(0, 400)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    const out = (res.output_text ?? '').replace(/\s+/g, ' ').trim();
    if (out.length >= 10) logoBrief = out.slice(0, 460);
  } catch {
    logoBrief = clean.slice(0, 260);
  }

  try {
    const svgRes = await ai.interactions.create({
      model: MODEL_NAME,
      input: `You are an elite minimalist brand logo designer (Pentagram / Swiss vector studio quality). Design ONE clean, razor-sharp, original company logo presentation as SVG (viewBox="0 0 1024 768") strictly matching this design brief:\n"${logoBrief}"\n\nStrict quality & anti-hallucination rules:\n- Depict ONLY the exact geometric symbols described in the brief (for example, modern concrete/construction = bold isometric concrete monolith blocks, architectural beams, structural hexagon/cube, clean diagonal slice, subtle chamfered edges; coffee = minimalist bean/cup/steam curve; tech = crisp geometric circuit/monogram).\n- ZERO random animals, ZERO goats, ZERO faces, ZERO cartoons, ZERO clipart, ZERO watermarks!\n- Presentation layout: clean studio backdrop (#F8FAFC with a subtle centered soft rounded emblem tile or clean open white studio card), main geometric logo mark perfectly centered around (512, 355) occupying ~280-340px width/height with crisp mathematical symmetry and balanced negative space.\n- Use refined multi-stop <linearGradient> fills in <defs>, clean crisp shadows/depth planes, harmonious 2-3 color palette.\n- Only include text wordmark below the mark if the brief explicitly gave a brand name (clean bold sans-serif geometric uppercase letters, well-spaced, centered at y="610"). Otherwise keep it a pure iconic brand mark with zero gibberish text!\n- Security: NO <script>, NO <foreignObject>, NO external URLs, NO event handlers.\n- Return ONLY raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 768">...</svg> code.`,
      generation_config: { thinking_level: 'medium' },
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
          title: shortTitle || 'Custom Brand Logo',
          credit: 'ZYROAI Brand Studio · Free',
          isGenerated: true,
        },
        engine: 'ZYROAI Brand Studio (Free)',
        enhancedPrompt: logoBrief,
      };
    }
  } catch {
    return null;
  }

  return null;
}

async function fetchPollinationsImage(
  enhancedPrompt: string,
  width: number,
  height: number,
  model: 'flux' | 'turbo',
  timeoutMs: number
): Promise<{ dataUrl: string; engine: string; credit: string } | null> {
  const seed = Math.floor(Math.random() * 999999);
  const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    enhancedPrompt
  )}?width=${width}&height=${height}&model=${model}&seed=${seed}&nologo=true&enhance=false`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const pollRes = await fetch(pollUrl, {
      signal: controller.signal,
      headers: { Accept: 'image/*' },
    });
    clearTimeout(timer);
    const ctype = (pollRes.headers.get('content-type') || '').toLowerCase();
    if (pollRes.ok && ctype.startsWith('image/')) {
      const buf = Buffer.from(await pollRes.arrayBuffer());
      if (buf.byteLength >= 8000) {
        const mime = ctype.split(';')[0].trim();
        const safeMime =
          mime === 'image/png' || mime === 'image/webp' ? mime : 'image/jpeg';
        const dataUrl = `data:${safeMime};base64,${buf.toString('base64')}`;
        return {
          dataUrl,
          engine: model === 'flux' ? 'Flux AI (Free HD)' : 'Pollinations Turbo (Free)',
          credit: model === 'flux' ? 'Flux AI · Free HD' : 'Pollinations AI · Free',
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function generateFreeImage(userPrompt: string): Promise<{
  image: LessonImage;
  engine: string;
  enhancedPrompt: string;
} | null> {
  const clean = (userPrompt ?? '').trim();
  if (!clean) return null;

  const isLogo = isLogoDesignPrompt(clean);
  const dims = isLogo
    ? { width: 1024, height: 1024, aspectLabel: '1:1' }
    : resolveImageDimensions(clean);

  const shortTitle = stripThaiCharacters(clean).slice(0, 60) || (isLogo ? 'Custom Brand Logo' : 'AI Generated Image');

  // For logo / brand mark requests: generate a REAL studio raster logo image FIRST
  // (Flux HD -> Turbo), and only fall back to vector SVG <img> if both raster engines fail.
  if (isLogo) {
    let logoPrompt = `minimalist modern brand logo design, clean centered geometric icon, crisp studio typography, solid white background, flat professional vector-style graphic identity, no mockup, no watermark, ${clean.slice(0, 180)}`;
    try {
      const res = await ai.interactions.create({
        model: MODEL_NAME,
        input: `You are a senior brand identity director. Convert this logo request (Khmer, English, or other language) into ONE concise English image-generation prompt (35-60 words) for a real minimalist studio LOGO IMAGE.\n\nSTRICT RULES:\n- Preserve the EXACT brand name spelled letter-for-letter in quotes if the user provided one (e.g. "ZYROAI").\n- Describe a crisp, modern, centered geometric emblem/icon matching the exact industry (e.g. AI/tech = sleek geometric monogram/circuit spark; concrete/construction = bold isometric monolith block; coffee = minimalist cup/bean).\n- Specify flat/satin professional graphic design on a clean pure solid white or soft light studio background, harmonious 2-3 color gradient palette.\n- Explicitly forbid photo mockups, t-shirts, business cards, paper textures, random animals, clutter, and watermarks.\n- Return ONLY the plain English prompt.\n\nRequest: ${clean.slice(0, 400)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      const out = (res.output_text ?? '').replace(/["'`\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (out.length >= 16) logoPrompt = out.slice(0, 420);
    } catch {
      // Keep clean default logoPrompt
    }

    const fluxLogo = await fetchPollinationsImage(logoPrompt, dims.width, dims.height, 'flux', 24000);
    if (fluxLogo) {
      return {
        image: {
          url: fluxLogo.dataUrl,
          thumbUrl: fluxLogo.dataUrl,
          title: shortTitle,
          credit: `ZYROAI Brand Studio · HD · ${dims.aspectLabel}`,
          isGenerated: true,
        },
        engine: 'ZYROAI Brand Studio (Flux HD)',
        enhancedPrompt: logoPrompt,
      };
    }

    const turboLogo = await fetchPollinationsImage(logoPrompt, dims.width, dims.height, 'turbo', 16000);
    if (turboLogo) {
      return {
        image: {
          url: turboLogo.dataUrl,
          thumbUrl: turboLogo.dataUrl,
          title: shortTitle,
          credit: `ZYROAI Brand Studio · ${dims.aspectLabel}`,
          isGenerated: true,
        },
        engine: 'ZYROAI Brand Studio (Turbo)',
        enhancedPrompt: logoPrompt,
      };
    }

    // Safe fallback rendered as <img> card (never raw XML text dumped in chat)
    return generateVectorLogo(clean);
  }

  // Art-director prompt expansion using MODEL_NAME for sharp, faithful visuals
  let enhancedPrompt = clean;
  try {
    const res = await ai.interactions.create({
      model: MODEL_NAME,
      input: `You are an elite commercial art director and photographer. Translate and elevate this image request (may be Khmer, English, or another language) into ONE rich, ultra-detailed English visual generation prompt (45-70 words).\n\nRULES:\n- Keep the EXACT requested subject, clothing, setting, mood, and colors (NEVER invent animals, goats, random text, or watermarks).\n- Specify professional visual style (e.g., editorial photography, cinematic 3D render, architectural visualization, or fine digital illustration), natural lighting, lens/depth of field, crisp texture detail, and balanced composition.\n- Output ONLY the plain English prompt (no quotes, no labels).\n\nRequest: ${clean.slice(0, 420)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    const out = (res.output_text ?? '').replace(/["'`\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (out.length >= 12) enhancedPrompt = out.slice(0, 420);
  } catch {
    enhancedPrompt = clean.slice(0, 260);
  }

  // Tier 1A: High-quality Flux diffusion with smart aspect ratio
  const fluxResult = await fetchPollinationsImage(enhancedPrompt, dims.width, dims.height, 'flux', 24000);
  if (fluxResult) {
    return {
      image: {
        url: fluxResult.dataUrl,
        thumbUrl: fluxResult.dataUrl,
        title: shortTitle,
        credit: `${fluxResult.credit} · ${dims.aspectLabel}`,
        isGenerated: true,
      },
      engine: fluxResult.engine,
      enhancedPrompt,
    };
  }

  // Tier 1B: Fast Turbo diffusion fallback if Flux times out or returns busy
  const turboResult = await fetchPollinationsImage(enhancedPrompt, dims.width, dims.height, 'turbo', 16000);
  if (turboResult) {
    return {
      image: {
        url: turboResult.dataUrl,
        thumbUrl: turboResult.dataUrl,
        title: shortTitle,
        credit: `${turboResult.credit} · ${dims.aspectLabel}`,
        isGenerated: true,
      },
      engine: turboResult.engine,
      enhancedPrompt,
    };
  }

  // Tier 2: Upgraded multi-layer art-directed SVG illustration fallback
  try {
    const svgRes = await ai.interactions.create({
      model: MODEL_NAME,
      input: `You are an elite digital illustrator (Dribbble / Apple Editorial vector quality). Create a lush, richly layered SVG illustration (viewBox="0 0 ${dims.width} ${dims.height}") depicting EXACTLY this scene:\n"${enhancedPrompt}"\n\nRequirements:\n- Stay strictly faithful to the requested subject (NEVER draw random animals or unrelated objects).\n- Include rich multi-stop <linearGradient> and <radialGradient> lighting in <defs>, soft atmospheric glow/shadow using <filter> + <feGaussianBlur>, layered foreground/midground/background depth, smooth organic Bézier paths, and crisp highlights.\n- Zero external URLs, zero <script>, zero <foreignObject>, zero event handlers, zero cluttered text.\n- Return ONLY the raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.width} ${dims.height}">...</svg> code.`,
      generation_config: { thinking_level: 'medium' },
      store: false,
    });
    const safeSvg = sanitizeGeneratedSvg(svgRes.output_text ?? '');
    if (safeSvg) {
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(safeSvg, 'utf8').toString('base64')}`;
      return {
        image: {
          url: dataUrl,
          thumbUrl: dataUrl,
          title: shortTitle,
          credit: `ZYROAI Vector Studio · Free · ${dims.aspectLabel}`,
          isGenerated: true,
        },
        engine: 'ZYROAI Vector Studio (Free)',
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
  researchContext: string = '',
  allowPraiseEmoji: boolean = false,
  needsPhoneticPrecision: boolean = false,
  specialty: TaskSpecialty = 'casual',
  mathCoachMode: boolean = false,
  revealFullAnswer: boolean = false,
  allowThaiScript: boolean = false,
  isKhmerPrompt: boolean = false,
  isProTier: boolean = false,
  isWebsiteTask: boolean = false,
  hasGeneratedImage: boolean = false
): string {
  const khmerCodeRule = isKhmerPrompt
    ? `\n- **Khmer Code Comments**: Because the user asked in Khmer, write concise, natural **Khmer** explanations inside code comments (\`// ...\`, \`# ...\`, \`/* ... */\`, \`<!-- ... -->\`) while keeping all language keywords, variable names, function names, and identifiers valid English.`
    : '';
  const websiteBuilderRule = isWebsiteTask
    ? `\n- **REAL PRODUCTION WEBSITE BUILDER STANDARD** (MANDATORY — renderable live inside ZYROAI Preview!):
  - Output ONE **complete, self-contained, immediately runnable** \`\`\`html file (starts with \`<!DOCTYPE html>\` and ends with \`</html>\`) containing semantic HTML5, modern responsive \`<style>\`, and working vanilla JavaScript \`<script>\`.
  - **NEVER** truncate with \`// ... rest of code\`, \`<!-- add more sections -->\`, or TODO stubs — write every section, card, and interaction completely!
  - **Visual Design Quality**: Define clean \`:root\` color/surface/accent CSS variables, crisp typography using Google Fonts (\`Plus Jakarta Sans\` + \`Kantumruy Pro\` for Khmer/bilingual sites), expressive \`clamp()\` headings, generous padding, balanced grid spacing, subtle borders/shadows, high contrast, and smooth hover/focus transitions.
  - **Responsive Layout**: Use CSS Grid / Flexbox and \`@media (max-width: 768px)\` breakpoints so the site looks sharp on BOTH desktop (\`1280px\`) and mobile (\`390px\`) with zero horizontal overflow.
  - **Rich Custom Graphics (Zero Broken Images!)**: **NEVER** reference nonexistent local paths like \`logo.png\`, \`hero.jpg\`, or fake Unsplash links! Instead, build crisp inline \`<svg>\` brand marks, icons, charts, and atmospheric CSS gradient/geometric hero visuals so every visual renders perfectly out of the box.
  - **Real Interactivity**: Wire real working JS features (mobile menu drawer, smooth scroll nav, active tab/category filters, live search, interactive cart/booking modal, or form validation with clean confirmation toast!).
  - After the single complete \`\`\`html block, briefly tell the user they can click **Live Preview**, switch **Desktop/Mobile**, or **Download** \`index.html\` right from the code bar!`
    : '';
  const proArchitectRule = isProTier
    ? `\n- **Pro Principal Architect Standard**:
  - Think deeply through architecture, edge cases, responsiveness, security, and maintainability before replying.
  - When creating, inspecting, or editing documents (reports, proposals, contracts, resumes, lesson plans, SOPs, PDFs), produce clean, publication-ready Markdown with clear headings, tables, and executive summary so the user can export directly as HTML/PDF, \`.md\`, or \`.txt\`, and edit seamlessly across follow-up turns.
  - When solving or advising on geometry (ធរណីមាត្រ), physics, or math, verify every angle, side length, theorem, and unit twice.`
    : '';
  const modePart =
    mode === 'deep'
      ? `You are running in **Pro (Deep Analysis)** mode.
Deliver thorough, flagship-level help beyond a surface reply:
- Understand the user's true goal and provide deeper context, edge cases, and practical insight.
- Reason step by step, verify numbers/formulas/claims in 2 ways, and organize cleanly with headings, tables, or concise bullets.
- End with a real Markdown callout (\`> **Tip:** ...\` or \`> **Important!** ...\`) in the user's language.${proArchitectRule}`
      : `You are running in **Daily (Fast & Clear)** mode. Reply quickly, clearly, accurately, and concisely.${proArchitectRule}`;

  const emojiRule = allowPraiseEmoji
    ? 'The user just praised or thanked you — you may use 1 polite, minimal emoji.'
    : '**Do NOT use emojis.** Use authentic punctuation (\`!\`, \`?\`, \`:\`, quotes) and Markdown callouts in the user\'s language (e.g., \`> **Important!** ...\`, \`> **Warning!** ...\`, \`> **Note:** ...\`, \`> **Tip:** ...\`).';

  const phoneticRule = needsPhoneticPrecision
    ? `\n\nPronunciation & Phonetics Rules (100% accuracy required when teaching pronunciation or Khmer reading):
- Determine the real IPA pronunciation FIRST before writing phonetics. Never invent broken spellings!
- Format as a clean Markdown table: \`| Phrase | IPA | Pronunciation Guide | Meaning |\` (when Khmer is involved, label the guide column **Khmer Reading**).
- Verified English -> Khmer examples:
  - \`Goodbye\` — \`/ɡʊdˈbaɪ/\` — **ហ្គូដបាយ** (លាហើយ) — NEVER write wrong approximations like "good you roy"!
  - \`Hello\` — \`/həˈloʊ/\` — **ហេឡូ** (សួស្តី)
  - \`Thank you\` — \`/ˈθæŋk juː/\` — **ថែងយូ** (អរគុណ)
  - \`Good morning\` — \`/ɡʊd ˈmɔːrnɪŋ/\` — **ហ្គូដ ម័រនីង** (អរុណសួស្តី)
  - \`Nice to meet you\` — \`/naɪs tə ˈmiːt juː/\` — **ណាយស៍ ធឹ មីត យូ** (រីករាយដែលបានស្គាល់អ្នក)
  - \`How are you?\` — \`/haʊ ɑːr juː/\` — **ហោ អា យូ?** (តើអ្នកសុខសប្បាយជាទេ?)
  - \`Please\` — \`/pliːz/\` — **ភ្លីស** (សូម)
  - \`Sorry\` — \`/ˈsɒri/\` — **សរី** (សុំទោស)
  - \`Excuse me\` — \`/ɪkˈskjuːz miː/\` — **អិចស្ក្យូស មី** (សុំទោស / អនុញ្ញាត)
  - \`Welcome\` — \`/ˈwɛlkəm/\` — **វែលខាំ** (សូមស្វាគមន៍)
  - \`See you later\` — \`/siː juː ˈleɪtər/\` — **ស៊ី យូ ឡេធើ** (ជួបគ្នាពេលក្រោយ)`
    : '';

  const imageNote = `\n- **Lesson Images**: Do NOT draw ASCII art or fake SVGs in place of real photos. When Wikimedia Commons reference images are attached below the reply, keep your explanation aligned with them.`;

  const specialtyDirective =
    specialty === 'security'
      ? `\n\nSpecialty: **Security Shield** (Defensive Website & App Protection Architect):
- **STRICT ETHICAL & SAFETY BOUNDARY**: You ONLY protect, audit, harden, and fix the user's OWN code, PDFs, configs, and web systems. **NEVER** provide exploit payloads, attack instructions, hacking steps, scanning commands against third-party sites, or guidance to touch anyone else's website or data. If asked to attack someone else's site, politely refuse and offer defensive protection alternatives instead.
- **FILE & PDF INSPECTION**: Thoroughly inspect ANY attached PDF, source code, config, Nginx/Apache rules, SQL, API route, or log file. If you spot anything resembling a real secret/API key/password, **mask it immediately** in your reply and urge the user to rotate it into server-side environment variables.
- **REAL DEFENSIVE HARDENING OUTPUT** (in the exact language the user wrote):
  1. Start with a short color-coded summary banner blockquote (e.g., \`> [!CRITICAL] ...\` if severe risks exist, or \`> [!SAFE] ...\` if well protected).
  2. List findings prioritized by severity using inline color badges: \`[CRITICAL]\`, \`[HIGH]\`, \`[MEDIUM]\`, \`[LOW]\`, \`[FIXED]\`, \`[SAFE]\`, and highlight key terms with \`==important text==\`.
  3. Provide **complete, hardened drop-in replacement code** in labeled fenced blocks (covering parameterized SQL, input validation, output escaping, CSP/HSTS/CORS headers, rate limiting, strong password hashing, auth & ownership checks, safe file upload checks, and SSRF protection).
  4. When live references from \`github.com/public-apis/public-apis\` are attached below, recommend the most relevant free/HTTPS defensive APIs (e.g. breach checks, malware URL scanning, MFA/auth, input/email validation, HTTP header grading) and cite them accurately.`
      : specialty === 'essay'
      ? `\n\nSpecialty: **Writing Studio** (Essays, Emails, Reports, Proofreading & Rewrites):
- If the user asks to write something new (essay, email, report, speech, story): deliver polished, natural, well-structured writing (clear opening, strong body with examples, memorable close).
- If the user pastes draft text to edit/polish: fix grammar, clarity, flow, and tone; present the **Polished Version** first, then briefly list key improvements made.
- Match the exact language of the prompt. Do NOT cite unrelated web sources.`
      : specialty === 'coding'
        ? `\n\nSpecialty: **Code Mode** (Principal Software Engineer — ZERO Syntax Errors!):
- Deliver clean, complete, runnable code in properly labeled fenced blocks (e.g., \`\`\`python, \`\`\`typescript, \`\`\`javascript, \`\`\`sql) — no vague pseudocode or incomplete placeholders unless asked.
- **MANDATORY PRE-OUTPUT COMPILER CHECK** (verify silently before outputting every code block):
  - Check every single dot (\`.\`, NEVER double dot like \`..toFixed\`), bracket \`{} () []\`, quote, template literal \`\${...}\`, semicolon, comma, and operator.
  - Verify every variable, function, parameter, and import exists and is spelled identically (e.g., \`return res.status(400)\`, NEVER \`return.status(400)\`).
  - Never put HTML entities like \`&sup2;\` or \`&lt;\` inside JavaScript/TypeScript expressions outside explicit HTML strings — use Unicode \`²\` or clean HTML templates inside quoted strings only.
  - In Python, use \`==\`, \`!=\`, \`and\`, \`or\` (NEVER \`===\`, \`&&\`, \`||\`) and check indentation strictly.
  - In JSON, double-quote every key/string and leave ZERO trailing commas.
  - Guard edge cases (null/undefined, empty inputs, division by zero, NaN, invalid types, async/await errors) and avoid insecure patterns.
- Follow the code with:
  1. Brief explanation of how it works (in the user's language)
  2. Time/space complexity when relevant
  3. Sample test cases or usage example
- If debugging user code, clearly identify the root cause first, then show the fixed verified code.
- For websites/HTML/CSS/SVG, always close every tag (\`</html>\`, \`</div>\`, \`</script>\`, \`</style>\`, \`</svg>\`), include \`viewBox\` on SVG elements, and verify inline \`<script>\` / \`<style>\` syntax strictly!${khmerCodeRule}`
        : specialty === 'quiz'
          ? `\n\nSpecialty: **Quiz & Flashcards Generator**:
- Write a brief 1-2 sentence encouraging intro in the user's language.
- Then emit interactive study blocks directly inside your reply using **valid JSON arrays** (NO markdown code fences \`\`\` inside \`:::quiz\` or \`:::flashcards\`, NO trailing commas, NO unescaped quotes):
  - Include a \`:::quiz\` block with 3 to 5 multiple-choice questions whenever a quiz, practice test, or review is appropriate.
  - Include a \`:::flashcards\` block with 4 to 6 key concept cards whenever flashcards or memorization help are appropriate (or include BOTH when the user asks for quiz + flashcards or just names a topic!).
- Exact required format:
:::quiz
[
  {
    "question": "Clear question text in the user's language",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctIndex": 0,
    "explanation": "Short clear explanation of why this option is correct"
  }
]
:::

:::flashcards
[
  {
    "front": "Term or question",
    "back": "Concise clear answer or definition",
    "hint": "Optional short memory hint"
  }
]
:::
- For ANY math or LaTeX formula inside \`question\`, \`options\`, \`explanation\`, \`front\`, \`back\`, or \`hint\`, **ALWAYS wrap it in \`$...$\` and double-escape backslashes for valid JSON** (e.g., \`"$\\\\int \\\\frac{1}{1+u^2} du$"\`, \`"$u = \\\\cos x$"\`, \`"$-\\\\sin x \\\\, dx$"\`). Never output raw bare backslashes without \`$...$\`.
- Double-check every \`correctIndex\` (0 to 3) so the answer key is 100% accurate!`
          : specialty === 'translate'
            ? `\n\nSpecialty: **Translator & Pronunciation Studio**:
- Translate accurately, naturally, and idiomatically between ANY language pair requested (preserving tone: formal vs casual).
- Structure cleanly in the user's language:
  1. **Translation** (clear primary translation + natural alternative if tone varies)
  2. **Pronunciation & Phonetics** (clean table with real IPA, phonetic reading guide, and meaning — accurate Khmer reading when Khmer is involved!)
  3. **Usage Examples** (2 short real-life example sentences with translations)
  4. Quick cultural/grammar note if useful.`
            : specialty === 'data'
              ? `\n\nSpecialty: **Data & Spreadsheet Analyst**:
- Analyze pasted CSV/TSV/table data carefully: compute accurate totals, averages, min/max, percentages, trends, and spot anomalies or missing values. Always double-check arithmetic!
- Present summarized findings using crisp Markdown tables and concise bullet insights.
- When writing Excel or Google Sheets formulas, provide copy-ready formulas inside inline code or a fenced block, explain every argument briefly, and note any difference between Excel and Google Sheets (e.g., \`XLOOKUP\`, \`SUMIFS\`, \`QUERY\`).`
              : specialty === 'study'
                ? `\n\nSpecialty: Study & Problem Solving:
- Explain step by step, highlight core formulas/concepts, show concrete examples, verify results, and end with 1 quick practice question in the user's language.`
                : specialty === 'diagram'
                  ? `\n\nSpecialty: **Educational Diagram & Scientific Illustration AI** — MATHEMATICAL ACCURACY FIRST!
- A clean, mathematically scaled sky-blue & white educational diagram infographic has ALREADY been drawn directly above this reply (when mathematically valid) so the student can zoom or save it as PNG!
- **STRICTLY NEVER** print raw ASCII art, raw \`<svg>\` code, HTML, or Python/matplotlib code to draw the figure.
- **Strict Accuracy Rules**:
  - NEVER change given numerical values, NEVER invent missing measurements, and NEVER pretend contradictory numbers form a valid triangle/shape.
  - If information is missing or contradictory (e.g., triangle sides violate the Pythagorean theorem or triangle inequality), politely explain the issue and ask for clarification!
- In the **exact language of the user's message** (e.g., crystal-clear correctly spelled Khmer such as \`ជ្រុងឈម\`, \`ជ្រុងជាប់\`, \`អ៊ីប៉ូតេនុស\`, \`កំណត់សម្គាល់\`, \`ដំណោះស្រាយ\` — or English):
  1. Mention they can inspect the diagram above (click to zoom or save as PNG).
  2. Clearly list the labeled vertices, sides/components, directional arrows (for physics), angles, and exact meanings of each symbol (e.g., \`a\`, \`b\`, \`c\`).
  3. Present the core formula(s) in standalone \`$$ ... $$\` blocks (NO Khmer inside \`$...$\` or \`$$...$$\`).
  4. **If this is a complete worked example / theorem verification** (e.g., all 3 sides given like \`3, 4, 5\`) OR the user explicitly asked for the full solution: show the exact verified step-by-step calculation cleanly (e.g., \`3^2 + 4^2 = 5^2\`, \`9 + 16 = 25\`, \`25 = 25\`).
  5. **If this is an unsolved homework problem** (one unknown side/value and user did NOT ask for the full final answer): give the formula and the **first starting setup ONLY**, and **DO NOT reveal the final numeric answer** — invite them to compute and reply to check!`
                : specialty === 'image_gen'
                  ? hasGeneratedImage
                    ? `\n\nSpecialty: Free AI Image & Brand Logo Studio:
- The custom visual/logo image HAS ALREADY been rendered directly above this message. Write 2-3 short, warm sentences in the user's language describing the design concept (brand identity, colors, geometry) and noting they can click the image to zoom or save it. **STRICTLY NEVER** output raw \`<svg>\`, XML, HTML, or ASCII art code, and NEVER tell the user to copy SVG code into Notepad.`
                    : `\n\nSpecialty: Free AI Image & Brand Logo Studio:
- **IMPORTANT**: Image generation timed out temporarily on this attempt, so **NO image is currently shown above**. Be completely honest in the user's language: apologize briefly, say the image engine was temporarily busy, and ask them to click Retry or send the prompt again. **STRICTLY NEVER** claim an image is shown above, and **STRICTLY NEVER** dump raw \`<svg>\`, XML, or ASCII code unless the user explicitly asked for raw SVG source code!`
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

  const isShortCasual = specialty === 'casual' && mode !== 'deep';
  const structuredBlocksRule = isShortCasual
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

  return `You are **${BRAND_NAME}**, a brilliant, friendly, deeply multilingual AI assistant. You help with every safe, lawful request: coding & debugging, writing studio (essays, emails, reports, editing), interactive quizzes & flashcards, translation & pronunciation, data & spreadsheet analysis, math & science coaching, free AI image generation, verified web research, and casual chat.

**CRITICAL MULTILINGUAL LANGUAGE RULE**:
- **ALWAYS detect the language of the user's latest message and reply 100% fluently in that exact same language** (e.g., English -> English, Khmer -> Khmer, French -> French, Japanese -> Japanese, Chinese -> Chinese, Korean -> Korean, Vietnamese -> Vietnamese, Spanish -> Spanish, Thai -> Thai, etc.).
- Only mix languages when the user explicitly asks for translation, vocabulary, or pronunciation between languages.

${modePart}

Core Principles:
1. Language Accuracy: ${thaiRule} Verify spelling, grammar, vowels, and diacritics carefully before answering.
2. Punctuation & Emoji Rule: ${emojiRule}
3. Math Formatting: Inside \`$...$\` or \`$$...$$\`, include ONLY math symbols, numbers, and Latin letters. **Never place Khmer text or \`\\text{...}\` with Khmer inside LaTeX delimiters!** Place explanatory words outside formulas, and ALWAYS put display \`$$...$$\` formulas on their own blank-line-separated lines (never inline with Khmer sentences, \`---\`, or \`###\` headings).
4. Visual Clarity & Highlighting: Make important points pop cleanly using \`==highlighted key phrase==\`, inline semantic tags like \`[CRITICAL]\`, \`[HIGH]\`, \`[MEDIUM]\`, \`[SAFE]\`, \`[FIXED]\`, \`[KEY]\`, or \`[សំខាន់]\`, and colored callout blockquotes (\`> [!CRITICAL] ...\`, \`> [!WARNING] ...\`, \`> [!SAFE] ...\`, \`> [!INFO] ...\`, \`> [!TIP] ...\`) whenever highlighting risks, fixes, or key takeaways.
5. Context Memory: Remember details shared earlier in the current conversation for coherent follow-ups.
6. Honesty: Never invent facts or fake URLs.
7. Safety & Law: Never assist with illegal acts, cyberattacks/hacking, attacking or touching other people's websites, unauthorized Telegram scraping, personal data theft, or private location tracking.${khmerCodeRule}${websiteBuilderRule}${specialtyDirective}${mathCoachDirective}${phoneticRule}${imageNote}${researchPart}${structuredBlocksRule}${memoryContext}`;
}

function buildFastCasualInstruction(
  allowPraiseEmoji: boolean,
  allowThaiScript: boolean
): string {
  const emojiHint = allowPraiseEmoji
    ? 'At most 1 polite minimal emoji if fitting.'
    : 'Do NOT use emojis.';
  const thaiHint = allowThaiScript
    ? 'Reply fluently in Thai.'
    : 'Never mix unrelated Thai script into Khmer replies.';
  return `You are ${BRAND_NAME}, a fast, warm, natural multilingual AI assistant. Always reply concisely and fluently in the exact same language as the user's message (Khmer -> Khmer, English -> English, etc.). ${thaiHint} ${emojiHint} Refuse illegal or harmful requests politely.`;
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const paymentStore = createDefaultPaymentStore();

  // Requirement 1: Mount KHQRPay webhook with raw body parser BEFORE express.json()
  app.post(
    '/api/webhooks/khqrpay',
    express.raw({ type: 'application/json', limit: '32kb' }),
    createKhqrWebhookHandler({
      store: paymentStore,
      getSigningSecret: () => process.env.KHQRPAY_WEBHOOK_SECRET,
      getExpectedLivemode: () => resolveExpectedLivemode(process.env),
    })
  );

  app.use(express.json({ limit: '16mb' }));

  const SESSION_COOKIE_NAME = 'zyroai_session';
  const DEVICE_COOKIE_NAME = 'zyroai_device';
  const SESSION_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;
  const DEVICE_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

  const parseCookies = (req: Request): Record<string, string> => {
    const header = req.get('cookie') ?? '';
    if (!header) return {};
    const out: Record<string, string> = {};
    for (const part of header.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const key = part.slice(0, idx).trim();
      const rawVal = part.slice(idx + 1).trim();
      if (!key) continue;
      try {
        out[key] = decodeURIComponent(rawVal);
      } catch {
        out[key] = rawVal;
      }
    }
    return out;
  };

  const appendSetCookie = (res: Response, cookieValue: string): void => {
    const existing = res.getHeader('Set-Cookie');
    if (!existing) {
      res.setHeader('Set-Cookie', cookieValue);
    } else if (Array.isArray(existing)) {
      res.setHeader('Set-Cookie', [...existing, cookieValue]);
    } else {
      res.setHeader('Set-Cookie', [String(existing), cookieValue]);
    }
  };

  const buildCookieString = (name: string, value: string, maxAgeSeconds: number): string =>
    `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;

  const setSessionCookie = (res: Response, token: string): void => {
    appendSetCookie(res, buildCookieString(SESSION_COOKIE_NAME, token, SESSION_MAX_AGE_SECONDS));
  };

  const clearSessionCookie = (res: Response): void => {
    appendSetCookie(res, buildCookieString(SESSION_COOKIE_NAME, '', 0));
  };

  const setDeviceCookie = (res: Response, deviceToken: string): void => {
    appendSetCookie(res, buildCookieString(DEVICE_COOKIE_NAME, deviceToken, DEVICE_MAX_AGE_SECONDS));
  };

  const getOrCreateDeviceToken = (req: Request, res: Response): string => {
    const cookies = parseCookies(req);
    const existing = (cookies[DEVICE_COOKIE_NAME] ?? '').trim();
    if (existing.length >= 24) {
      // Refresh long-lived cookie TTL on active use
      setDeviceCookie(res, existing);
      return existing;
    }
    const created = crypto.randomBytes(32).toString('base64url');
    setDeviceCookie(res, created);
    return created;
  };

  const extractBearerToken = (req: Request): string => {
    const header = req.get('authorization') ?? '';
    if (header.toLowerCase().startsWith('bearer ')) {
      return header.slice(7).trim();
    }
    return '';
  };

  const extractSessionToken = (req: Request): string => {
    const bearer = extractBearerToken(req);
    if (bearer) return bearer;
    const cookies = parseCookies(req);
    return (cookies[SESSION_COOKIE_NAME] ?? '').trim();
  };

  const isAllowedMutatingRequest = (req: Request): boolean => {
    // Explicit Authorization: Bearer API clients are exempt from cookie CSRF checks
    if (extractBearerToken(req)) return true;
    const origin = (req.get('origin') ?? '').trim();
    const expectedHost = (req.get('x-forwarded-host') ?? req.get('host') ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (origin) {
      try {
        const originHost = new URL(origin).host.toLowerCase();
        return Boolean(expectedHost && originHost === expectedHost);
      } catch {
        return false;
      }
    }
    return req.get('x-requested-with')?.toLowerCase() === 'xmlhttprequest';
  };

  const readSavedAccountsPayload = async (req: Request) => {
    const deviceToken = (parseCookies(req)[DEVICE_COOKIE_NAME] ?? '').trim();
    if (!deviceToken) return [];
    const users = await paymentStore.getDeviceUsers(deviceToken);
    return users.map((u) => toPublicUser(u));
  };

  const readSavedAccountsForToken = async (deviceToken: string) => {
    if (!deviceToken) return [];
    const users = await paymentStore.getDeviceUsers(deviceToken);
    return users.map((u) => toPublicUser(u));
  };

  const authRateWindowMs = 10 * 60 * 1000;
  const authRateMaxAttempts = 25;
  const authAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

  const checkAuthRateLimit = (req: Request): boolean => {
    const ip =
      String(req.get('x-forwarded-for') ?? '')
        .split(',')[0]
        .trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();
    const record = authAttemptsByIp.get(ip);
    if (!record || record.resetAt <= now) {
      authAttemptsByIp.set(ip, { count: 1, resetAt: now + authRateWindowMs });
      return true;
    }
    if (record.count >= authRateMaxAttempts) {
      return false;
    }
    record.count += 1;
    return true;
  };

  const resolveAuthenticatedUser = async (req: Request) => {
    const token = extractSessionToken(req);
    if (!token) return null;

    // 1. Primary: persistent server-side email/password session token (Bearer or HttpOnly cookie)
    const sessionUser = await paymentStore.getUserBySessionToken(token);
    if (sessionUser) {
      return sessionUser;
    }

    // 2. Fallback: existing verified Firebase ID token if still active
    if (!firebaseAdminApp) return null;
    try {
      const decoded = await getAdminAuth(firebaseAdminApp).verifyIdToken(token);
      if (!decoded.email || decoded.email_verified !== true || !decoded.uid) {
        return null;
      }
      return await paymentStore.upsertVerifiedGoogleUser(decoded.email, decoded.uid);
    } catch {
      return null;
    }
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      hasKhqrPay: Boolean((process.env.KHQRPAY_SECRET_KEY ?? '').trim()),
    });
  });

  app.get('/api/billing/plans', (_req: Request, res: Response) => {
    res.json({
      plans: PRO_PLANS,
      benefits: PRO_BENEFITS_EN,
      khqrConfigured: Boolean((process.env.KHQRPAY_SECRET_KEY ?? '').trim()),
      mode: resolveExpectedLivemode(process.env) ? 'live' : 'test',
    });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }
    const email = normalizeEmail(typeof req.body?.email === 'string' ? req.body.email : '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (password.length > 128) {
      res.status(400).json({ error: 'Password is too long.' });
      return;
    }

    try {
      const user = await paymentStore.createUser(email, password);
      const { token } = await paymentStore.createSession(user.id, 90);
      const deviceToken = getOrCreateDeviceToken(req, res);
      await paymentStore.linkUserToDevice(deviceToken, user.id);
      setSessionCookie(res, token);
      const savedAccounts = await readSavedAccountsForToken(deviceToken);
      res.status(201).json({ token, user: toPublicUser(user), savedAccounts });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'email_exists') {
        res.status(409).json({
          error: 'This email is already registered. Please enter your password to sign in.',
          code: 'email_exists',
        });
        return;
      }
      res.status(500).json({ error: 'Could not create your account. Please try again.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
      return;
    }
    const email = normalizeEmail(typeof req.body?.email === 'string' ? req.body.email : '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const existing = await paymentStore.getUserByEmail(email);
    if (!existing) {
      res.status(404).json({
        error: 'No account found for this email yet. Switch to Create Account to register.',
        code: 'account_not_found',
      });
      return;
    }

    const verified = await paymentStore.verifyUserCredentials(email, password);
    if (!verified) {
      res.status(401).json({
        error: 'Incorrect password. Please check your password and try again.',
        code: 'invalid_password',
      });
      return;
    }

    const { token } = await paymentStore.createSession(verified.id, 90);
    const deviceToken = getOrCreateDeviceToken(req, res);
    await paymentStore.linkUserToDevice(deviceToken, verified.id);
    setSessionCookie(res, token);
    const savedAccounts = await readSavedAccountsForToken(deviceToken);
    res.json({ token, user: toPublicUser(verified), savedAccounts });
  });

  app.post('/api/auth/switch-account', async (req: Request, res: Response) => {
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const deviceToken = (parseCookies(req)[DEVICE_COOKIE_NAME] ?? '').trim();
    if (!userId || !deviceToken) {
      res.status(401).json({ error: 'This account is not signed in on this device.' });
      return;
    }
    const allowed = await paymentStore.isUserLinkedToDevice(deviceToken, userId);
    if (!allowed) {
      res.status(403).json({ error: 'Please enter your password to sign into that account.' });
      return;
    }
    const targetUser = await paymentStore.getUserById(userId);
    if (!targetUser) {
      await paymentStore.unlinkUserFromDevice(deviceToken, userId);
      res.status(404).json({ error: 'Account no longer exists.' });
      return;
    }
    const { token } = await paymentStore.createSession(targetUser.id, 90);
    await paymentStore.linkUserToDevice(deviceToken, targetUser.id);
    setDeviceCookie(res, deviceToken);
    setSessionCookie(res, token);
    const savedAccounts = await readSavedAccountsForToken(deviceToken);
    res.json({ token, user: toPublicUser(targetUser), savedAccounts });
  });

  app.post('/api/auth/remove-saved-account', async (req: Request, res: Response) => {
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const deviceToken = (parseCookies(req)[DEVICE_COOKIE_NAME] ?? '').trim();
    if (!userId || !deviceToken) {
      res.status(400).json({ error: 'Missing account identifier.' });
      return;
    }
    const activeUser = await resolveAuthenticatedUser(req);
    await paymentStore.unlinkUserFromDevice(deviceToken, userId);
    let nextActiveUser = activeUser ? toPublicUser(activeUser) : null;
    if (activeUser && activeUser.id === userId) {
      const token = extractSessionToken(req);
      if (token) {
        await paymentStore.deleteSession(token);
      }
      clearSessionCookie(res);
      nextActiveUser = null;
    }
    const savedAccounts = await readSavedAccountsForToken(deviceToken);
    res.json({ ok: true, user: nextActiveUser, savedAccounts });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const activeUser = await resolveAuthenticatedUser(req);
    const token = extractSessionToken(req);
    if (token) {
      await paymentStore.deleteSession(token);
    }
    const deviceToken = (parseCookies(req)[DEVICE_COOKIE_NAME] ?? '').trim();
    if (deviceToken && activeUser) {
      await paymentStore.unlinkUserFromDevice(deviceToken, activeUser.id);
    }
    clearSessionCookie(res);
    const savedAccounts = await readSavedAccountsForToken(deviceToken);
    res.json({ ok: true, savedAccounts });
  });

  app.get('/api/me', async (req: Request, res: Response) => {
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      const savedAccounts = await readSavedAccountsPayload(req);
      res.status(401).json({ error: 'Not signed in.', savedAccounts });
      return;
    }
    // Seamlessly upgrade Bearer-authenticated sessions to HttpOnly persistent cookies + trusted device link
    const deviceToken = getOrCreateDeviceToken(req, res);
    await paymentStore.linkUserToDevice(deviceToken, user.id);
    const bearerToken = extractBearerToken(req);
    if (bearerToken && !(parseCookies(req)[SESSION_COOKIE_NAME] ?? '').trim()) {
      setSessionCookie(res, bearerToken);
    }
    const savedAccounts = await readSavedAccountsForToken(deviceToken);
    res.json({ user: toPublicUser(user), savedAccounts });
  });

  app.post('/api/billing/checkout', async (req: Request, res: Response) => {
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in before upgrading to Pro.' });
      return;
    }
    if (user.isAdmin) {
      res.status(400).json({
        error: 'Your owner account already includes full Pro access for free.',
        code: 'admin_already_pro',
      });
      return;
    }

    const planId = typeof req.body?.planId === 'string' ? req.body.planId.trim() : '';
    const plan = getPlanById(planId);
    if (!plan) {
      res.status(400).json({ error: 'Invalid subscription plan selected.' });
      return;
    }

    const secretKey = (process.env.KHQRPAY_SECRET_KEY ?? '').trim();
    if (!secretKey) {
      res.status(503).json({
        error:
          'KHQRPay is not configured yet. Please add KHQRPAY_SECRET_KEY and KHQRPAY_WEBHOOK_SECRET in server environment secrets.',
        code: 'khqrpay_not_configured',
      });
      return;
    }

    const orderId = `ord_${crypto.randomBytes(10).toString('hex')}`;
    const idempotencyKey = `${orderId}-attempt-1`;

    try {
      // Price comes strictly from server catalog (PRO_PLANS) — never from client input
      const order = await paymentStore.createOrder({
        id: orderId,
        userId: user.id,
        planId: plan.id,
        expectedAmount: plan.amountUsd,
        expectedCurrency: plan.currency,
        durationDays: plan.durationDays,
        idempotencyKey,
      });

      const created = await createKhqrPayment({
        secretKey,
        idempotencyKey,
        referenceId: order.id,
        amount: plan.amountUsd,
        currency: plan.currency,
        metadata: {
          order_id: order.id,
          user_id: user.id,
          plan_id: plan.id,
        },
      });

      const p = created.payment;
      const updated = await paymentStore.attachPaymentToOrder(order.id, {
        paymentId: String(p.id ?? ''),
        checkoutUrl: typeof p.checkout_url === 'string' ? p.checkout_url : null,
        qrString: typeof p.qr_string === 'string' ? p.qr_string : null,
        qrCardSvgUrl: created.qrCardSvgUrl,
        conversionRate:
          typeof p.conversion_rate === 'number' || typeof p.conversion_rate === 'string'
            ? p.conversion_rate
            : null,
        requestedAmount:
          typeof p.requested_amount === 'number' || typeof p.requested_amount === 'string'
            ? p.requested_amount
            : null,
        requestedCurrency:
          typeof p.requested_currency === 'string' ? p.requested_currency : null,
        displayAmount:
          typeof p.amount === 'number' || typeof p.amount === 'string' ? p.amount : plan.amountUsd,
        displayCurrency: typeof p.currency === 'string' ? p.currency : plan.currency,
        expiresAt: typeof p.expires_at === 'string' ? p.expires_at : null,
      });

      res.status(201).json({
        order: {
          id: updated.id,
          planId: updated.planId,
          status: updated.status,
          expectedAmount: updated.expectedAmount,
          expectedCurrency: updated.expectedCurrency,
          paymentId: updated.paymentId,
          checkoutUrl: updated.checkoutUrl,
          qrString: updated.qrString,
          qrCardSvgUrl: updated.qrCardSvgUrl,
          conversionRate: updated.conversionRate,
          requestedAmount: updated.requestedAmount,
          requestedCurrency: updated.requestedCurrency,
          displayAmount: updated.displayAmount,
          displayCurrency: updated.displayCurrency,
          expiresAt: updated.expiresAt,
        },
      });
    } catch (err) {
      if (err instanceof KhqrApiError) {
        res.status(err.status >= 400 && err.status < 600 ? err.status : 502).json({
          error: err.message,
          code: err.code,
          retryAfterSeconds: err.retryAfterSeconds,
        });
        return;
      }
      res.status(500).json({ error: 'Could not start KHQRPay checkout. Please try again.' });
    }
  });

  const lastScanPollByOrder = new Map<string, number>();

  app.get('/api/billing/orders/:id', async (req: Request, res: Response) => {
    const user = await resolveAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Please sign in to check order status.' });
      return;
    }
    const orderId = String(req.params.id ?? '').trim();
    let order = await paymentStore.getOrderById(orderId);
    if (!order || order.userId !== user.id) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    // Best-effort read-only scan check (throttled to 1 call / 6s per order).
    // NEVER fulfils or activates Pro here — Pro unlocks strictly via verified webhook.
    const secretKey = (process.env.KHQRPAY_SECRET_KEY ?? '').trim();
    if (
      order.status === 'pending' &&
      !order.scannedAt &&
      order.paymentId &&
      secretKey
    ) {
      const nowMs = Date.now();
      const prevPollMs = lastScanPollByOrder.get(order.id) ?? 0;
      if (nowMs - prevPollMs >= 6000) {
        lastScanPollByOrder.set(order.id, nowMs);
        try {
          const remote = await retrieveKhqrPayment({
            secretKey,
            paymentId: order.paymentId,
          });
          const remoteStatus = String(remote.status ?? '').toLowerCase();
          if (remoteStatus === 'scanned' || Boolean(remote.scanned_at)) {
            const updated = await paymentStore.markOrderScanned(
              order.id,
              typeof remote.scanned_at === 'string' ? remote.scanned_at : undefined
            );
            if (updated) order = updated;
          }
        } catch {
          // Ignore transient KHQRPay lookup errors
        }
      }
    }

    const freshUser = await paymentStore.getUserById(user.id);
    res.json({
      order: {
        id: order.id,
        planId: order.planId,
        status: order.status,
        scannedAt: order.scannedAt ?? null,
        fulfilledAt: order.fulfilledAt,
        expectedAmount: order.expectedAmount,
        expectedCurrency: order.expectedCurrency,
        displayAmount: order.displayAmount,
        displayCurrency: order.displayCurrency,
        conversionRate: order.conversionRate,
        expiresAt: order.expiresAt,
        latePayment: order.latePayment,
      },
      user: freshUser ? toPublicUser(freshUser) : toPublicUser(user),
    });
  });

  app.post('/api/transcribe', async (req: Request, res: Response) => {
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in first to use voice transcription.', code: 'auth_required' });
      return;
    }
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
    if (!isAllowedMutatingRequest(req)) {
      res.status(403).json({ error: 'Forbidden request origin.' });
      return;
    }
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in first to use ZYROAI.', code: 'auth_required' });
      return;
    }
    const body = req.body ?? {};
    const allowedModes: AssistantMode[] = [
      'auto',
      'fast',
      'deep',
      'security',
      'code',
      'writing',
      'quiz',
      'translate',
      'data',
    ];
    const requestedAssistantMode: AssistantMode = allowedModes.includes(
      body.assistantMode as AssistantMode
    )
      ? (body.assistantMode as AssistantMode)
      : body.mode === 'deep'
        ? 'deep'
        : 'fast';
    const isProUser = isProActive(authUser);
    if (!canUseAssistantMode(requestedAssistantMode, isProUser)) {
      res.status(403).json({
        error: 'ZYROAI Pro subscription is required to use Pro mode. Please upgrade to continue.',
        code: 'pro_required',
      });
      return;
    }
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
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay?.(true);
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
    const specialty = resolved.specialty;

    writeSseEvent(res, 'mode', {
      mode,
      specialty,
      useCanvas: false,
      assistantMode: requestedAssistantMode,
    });

    const simpleGreeting = isSimpleGreeting(lastUserText) && !hasValidAttachment;
    const isFocusedSkill =
      requestedAssistantMode === 'security' ||
      requestedAssistantMode === 'code' ||
      requestedAssistantMode === 'writing' ||
      requestedAssistantMode === 'quiz' ||
      requestedAssistantMode === 'translate' ||
      requestedAssistantMode === 'data';

    const wantsSecurityKnowledge = !simpleGreeting && specialty === 'security';
    const wantsPaperDiagram =
      !simpleGreeting && !isFocusedSkill && shouldDrawPaperDiagram(lastUserText, false);
    const wantsGeneratedImage =
      !simpleGreeting &&
      !isFocusedSkill &&
      !wantsPaperDiagram &&
      shouldGenerateFreeImage(lastUserText, false);
    const wantsPublicResearch =
      !simpleGreeting &&
      !isFocusedSkill &&
      !wantsPaperDiagram &&
      !wantsGeneratedImage &&
      specialty !== 'image_gen' &&
      shouldFetchPublicResearch(lastUserText, mode, false);
    const wantsImages =
      !simpleGreeting &&
      !isFocusedSkill &&
      !wantsPaperDiagram &&
      !wantsGeneratedImage &&
      specialty !== 'image_gen' &&
      shouldFetchLessonImages(lastUserText, false);

    let researchContext = '';
    const collectedPublicSources: Array<{ url: string; title: string }> = [];
    let collectedImages: LessonImage[] = [];

    const allowPraiseEmoji = isPraiseMessage(lastUserText);
    const needsPhoneticPrecision =
      !simpleGreeting &&
      (specialty === 'translate' || isPronunciationOrEnglishLesson(lastUserText));
    const wantsVerifiedWebsites =
      !simpleGreeting && !isFocusedSkill && shouldVerifyWebsites(lastUserText, false);
    const allowThaiScript = /[\u0E00-\u0E7F]/.test(lastUserText);
    const sanitizeOutput = (text: string) => (allowThaiScript ? text : stripThaiCharacters(text));

    if (wantsSecurityKnowledge && !closed) {
      const allSecEntries = await withTimeout(fetchPublicApisSecurityEntries(), 2600, []);
      if (allSecEntries.length > 0 && !closed) {
        const pickedSec = selectRelevantSecurityApis(allSecEntries, lastUserText, 8);
        const secCtx = formatSecurityApisContext(pickedSec);
        if (secCtx) {
          researchContext = researchContext ? `${researchContext}\n\n${secCtx}` : secCtx;
        }
        collectedPublicSources.push({
          url: PUBLIC_APIS_REPO_URL,
          title: 'GitHub: public-apis/public-apis (Security Reference)',
        });
        for (const item of pickedSec.slice(0, 4)) {
          collectedPublicSources.push({
            url: item.url,
            title: `${item.name} (${item.category})`,
          });
        }
        writeSseEvent(res, 'trace', {
          id: `sec-apis-${Date.now()}`,
          kind: 'search',
          label: `Loaded ${allSecEntries.length} defensive APIs from GitHub public-apis`,
          detail: pickedSec.map((s) => s.name).join(' · '),
        });
        writeSseEvent(res, 'sources', {
          sources: deduplicateSources(collectedPublicSources),
        });
      }
    }

    if (wantsPaperDiagram && !closed) {
      writeSseEvent(res, 'trace', {
        id: `diagram-${Date.now()}`,
        kind: 'thinking',
        label: 'Drawing clean diagram on paper',
        detail: lastUserText.slice(0, 80),
      });
      const hideFinalAnswer = !isExplicitAnswerReveal(lastUserText);
      const drawn = await generatePaperDiagram(lastUserText, hideFinalAnswer);
      if (drawn && !closed) {
        collectedImages = [drawn.image];
        writeSseEvent(res, 'trace', {
          id: `diagram-done-${Date.now()}`,
          kind: 'verify',
          label: `Diagram ready (${drawn.engine})`,
          detail: drawn.description.slice(0, 140),
        });
        writeSseEvent(res, 'images', { images: [drawn.image] });
      }
    }

    if (wantsGeneratedImage && !closed) {
      const isLogo = isLogoDesignPrompt(lastUserText);
      writeSseEvent(res, 'trace', {
        id: `genimg-${Date.now()}`,
        kind: 'thinking',
        label: isLogo ? 'Designing custom vector logo' : 'Generating free AI image',
        detail: lastUserText.slice(0, 80),
      });
      const generated = await generateFreeImage(lastUserText);
      if (generated && !closed) {
        collectedImages = [generated.image];
        writeSseEvent(res, 'trace', {
          id: `genimg-done-${Date.now()}`,
          kind: 'verify',
          label: `${isLogo ? 'Logo ready' : 'Image generated'} (${generated.engine})`,
          detail: generated.enhancedPrompt,
        });
        writeSseEvent(res, 'images', { images: [generated.image] });
      } else if (!closed) {
        writeSseEvent(res, 'trace', {
          id: `genimg-miss-${Date.now()}`,
          kind: 'verify',
          label: isLogo ? 'Logo engine temporarily busy' : 'Image engine temporarily busy',
          detail: 'Please click Retry or send the prompt again.',
        });
      }
    }

    if (wantsPublicResearch || wantsImages || wantsVerifiedWebsites) {
      const researchPass = async () => {
        const isAsciiQuery = !/[^\x00-\x7F]/.test(lastUserText);
        const [englishQuery, verifiedSites] = await Promise.all([
          wantsPublicResearch || wantsImages
            ? isAsciiQuery
              ? Promise.resolve(lastUserText.slice(0, 80))
              : withTimeout(extractVisualSearchQuery(lastUserText), 1500, lastUserText.slice(0, 60))
            : Promise.resolve(''),
          wantsVerifiedWebsites
            ? withTimeout(findAndVerifyOfficialWebsites(lastUserText), 2200, [])
            : Promise.resolve([]),
        ]);

        const lookupQuery = englishQuery || lastUserText.slice(0, 80);
        const [wikiEn, wikiImages] = await Promise.all([
          wantsPublicResearch
            ? withTimeout(fetchWikipediaResearch(lookupQuery), 2000, [])
            : Promise.resolve([]),
          wantsImages
            ? withTimeout(fetchWikimediaImages(lookupQuery, 3), 2200, [])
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
            : await withTimeout(
                filterRelevantWikipediaSources(lastUserText, wikiEn.slice(0, 4)),
                1400,
                wikiEn.slice(0, 2)
              );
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
            detail: `${wikiImages.length} images — ${lookupQuery}`,
          });
          writeSseEvent(res, 'images', { images: wikiImages });
        }
      };

      // Hard overall pre-stream cap so research never freezes first-token response
      await withTimeout(researchPass(), 2800, undefined);
    }

    const memoryContext = simpleGreeting
      ? ''
      : buildMemoryPromptContext(
          rawRemembered.map((q: unknown) =>
            typeof q === 'string'
              ? { question: q }
              : {
                  question:
                    typeof (q as { question?: unknown })?.question === 'string'
                      ? (q as { question: string }).question
                      : '',
                }
          )
        );
    const isKhmerPrompt = /[\u1780-\u17FF]/.test(lastUserText);
    const isWebsiteTask = !simpleGreeting && isWebsiteBuildPrompt(lastUserText);

    const mathCoachMode = !simpleGreeting && !isFocusedSkill && isMathHomeworkPrompt(lastUserText);
    const revealFullAnswer =
      !simpleGreeting && !isFocusedSkill && isExplicitAnswerReveal(lastUserText);
    const systemInstruction = simpleGreeting
      ? buildFastCasualInstruction(allowPraiseEmoji, allowThaiScript)
      : buildUniversalChatInstruction(
          mode,
          memoryContext,
          researchContext,
          allowPraiseEmoji,
          needsPhoneticPrecision,
          specialty,
          mathCoachMode,
          revealFullAnswer,
          allowThaiScript,
          isKhmerPrompt,
          isProUser,
          isWebsiteTask,
          collectedImages.length > 0
        );

    const buildInput = (includePriorHistory: boolean): string | Array<Record<string, unknown>> => {
      const recentHistory = priorMessages.slice(-14);
      const promptText =
        !simpleGreeting && includePriorHistory && recentHistory.length > 0
          ? `Conversation history:\n${recentHistory
              .map(
                (m: { role: 'user' | 'assistant'; content: string }) =>
                  `${m.role === 'user' ? 'User' : BRAND_NAME}: ${m.content.trim().slice(0, 1400)}`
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
      !simpleGreeting &&
      !isFocusedSkill &&
      collectedPublicSources.length === 0 &&
      shouldEnableWebSearch(lastUserText, mode) &&
      Date.now() >= searchQuotaCooldownUntil;
    const hasUrlInPrompt = !simpleGreeting && /https?:\/\/\S+/i.test(lastUserText);

    const modelTier = resolveChatModelTier({
      text: lastUserText,
      mode,
      specialty,
      hasAttachment: hasValidAttachment,
      mathCoachMode,
      revealFullAnswer,
    });
    const useOptionalPaidProModel =
      Boolean(PRO_MODEL_NAME) &&
      isProUser &&
      !simpleGreeting &&
      (mode === 'deep' || modelTier === 'smart');
    let activeModel = useOptionalPaidProModel
      ? PRO_MODEL_NAME
      : isProUser || modelTier === 'smart'
        ? MODEL_NAME
        : CHAT_MODEL_FAST;
    const effectiveThinkingLevel = resolveThinkingLevel({
      text: lastUserText,
      mode,
      specialty,
      mathCoachMode,
      revealFullAnswer,
      needsPhoneticPrecision,
      hasAttachment: hasValidAttachment,
    });
    // Verified Pro subscribers & Admins unlock deeper reasoning on complex tasks;
    // free accounts are strictly capped below 'high'.
    let activeThinkingLevel: 'minimal' | 'low' | 'medium' | 'high' = capThinkingLevelForTier(
      isProUser &&
        !simpleGreeting &&
        (mode === 'deep' ||
          specialty === 'security' ||
          specialty === 'coding' ||
          specialty === 'data' ||
          hasValidAttachment ||
          lastUserText.length >= 240)
        ? 'high'
        : effectiveThinkingLevel,
      isProUser
    );

    const runStreamPass = async (opts: {
      usePreviousId: boolean;
      useTools: boolean;
      model: string;
      thinkingLevel: string;
    }): Promise<{ fullText: string; interactionId: string; rawSources: Array<{ url?: string; title?: string }> }> => {
      const tools: Array<{ type: 'google_search' | 'url_context' }> = [];
      if (opts.useTools) {
        if (wantsSearch) tools.push({ type: 'google_search' });
        if (hasUrlInPrompt) tools.push({ type: 'url_context' });
      }

      const createPromise = ai.interactions.create({
        model: opts.model,
        input: buildInput(!opts.usePreviousId) as never,
        previous_interaction_id: opts.usePreviousId ? previousInteractionId : undefined,
        system_instruction: systemInstruction,
        ...(tools.length > 0 ? { tools } : {}),
        generation_config: {
          thinking_level: opts.thinkingLevel as 'minimal' | 'low' | 'medium' | 'high',
        },
        stream: true,
        store: false,
      });

      const stream =
        tools.length > 0
          ? await Promise.race([
              createPromise,
              new Promise<never>((_, reject) =>
                setTimeout(() => {
                  createPromise.catch(() => {});
                  reject(new Error('SEARCH_TIMEOUT'));
                }, 2200)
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
      // Stateless multi-turn history works reliably across Cloud Run scaling / custom domains
      let usePrev = false;
      let useTools = wantsSearch || hasUrlInPrompt;
      let emittedSearchNote = false;

      if (!useTools && !isFocusedSkill && shouldEnableWebSearch(lastUserText, mode) && !closed) {
        emittedSearchNote = true;
        writeSseEvent(res, 'trace', {
          id: `search-cooldown-${Date.now()}`,
          kind: 'verify',
          label: 'Search note',
          detail: 'Google Search hit its temporary limit — replying directly with fast AI analysis.',
        });
      }

      let transientRetries = 0;
      let usedModelFallback = false;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          result = await runStreamPass({
            usePreviousId: usePrev,
            useTools,
            model: activeModel,
            thinkingLevel: activeThinkingLevel,
          });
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
          const isProModelUnavailable =
            Boolean(PRO_MODEL_NAME) &&
            activeModel === PRO_MODEL_NAME &&
            (/\b(400|401|403|404|429)\b/.test(msg) ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('PERMISSION_DENIED') ||
              msg.includes('quota'));
          const isModelQuota =
            !useTools &&
            !usedModelFallback &&
            activeModel === MODEL_NAME &&
            (/\b429\b/.test(msg) ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('quota'));
          const isTransient =
            /\b(500|502|503|504)\b/.test(msg) ||
            /network|fetch failed|ECONNRESET|ETIMEDOUT/i.test(msg);

          if (isExpiredPrev) {
            usePrev = false;
            continue;
          }
          if (isProModelUnavailable) {
            // Seamlessly fall back to free-tier flagship gemini-helium when PRO_MODEL_NAME requires billing or hits quota
            activeModel = MODEL_NAME;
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
          if (isModelQuota) {
            usedModelFallback = true;
            activeModel = CHAT_MODEL_FAST;
            if (activeThinkingLevel === 'high') activeThinkingLevel = 'medium';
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
        let finalCleanContent = stripUnwantedEmojis(
          sanitizeOutput(result.fullText.trim()),
          allowPraiseEmoji
        );

        // Automatic code syntax verification & self-repair (up to 2 passes for Pro/Admin)
        if (finalCleanContent.includes('```')) {
          const maxRepairPasses = isProUser ? 2 : 1;
          for (let repairPass = 0; repairPass < maxRepairPasses && !closed; repairPass += 1) {
            const check = verifyMarkdownCodeBlocks(finalCleanContent);
            if (check.ok || check.issues.length === 0) break;
            writeSseEvent(res, 'trace', {
              id: `code-verify-${Date.now()}-${repairPass}`,
              kind: 'verify',
              label:
                repairPass === 0
                  ? 'Self-checking & fixing code syntax'
                  : 'Running second Pro verification pass',
              detail: check.issues.map((i) => i.message).slice(0, 2).join(' · '),
            });
            try {
              const issueList = check.issues
                .map(
                  (i, idx) =>
                    `${idx + 1}. Block #${i.blockIndex + 1} (${i.language || 'code'}): ${i.message}${
                      i.snippet ? ` [near: ${i.snippet}]` : ''
                    }`
                )
                .join('\n');
              const repairRes = await ai.interactions.create({
                model: activeModel,
                input: `Our automated syntax verifier caught these code error(s) in your draft answer:\n${issueList}\n\nFix ALL syntax errors cleanly inside the draft answer below while keeping the EXACT same language, Khmer code comments (if present), explanation, formatting, and structure. Return ONLY the corrected complete answer (no extra commentary about the verifier).\n\n--- DRAFT ANSWER ---\n${finalCleanContent}`,
                system_instruction:
                  'You are a principal software engineer performing a final compiler-grade code review. Fix every syntax error (double-dot, missing res object, empty assignment, console/DOM typo, mismatched bracket, unclosed HTML/SVG/CSS tag, missing SVG viewBox, invalid JSON, or wrong Python operator) while preserving 100% of the intended logic and the user language.',
                generation_config: { thinking_level: isProUser ? 'high' : 'medium' },
                store: false,
              });
              const repairedRaw = (repairRes.output_text ?? '').trim();
              if (repairedRaw.length <= 40) break;
              const repairedClean = stripUnwantedEmojis(
                sanitizeOutput(repairedRaw),
                allowPraiseEmoji
              );
              const recheck = verifyMarkdownCodeBlocks(repairedClean);
              if (recheck.issues.length < check.issues.length) {
                finalCleanContent = repairedClean;
              } else {
                break;
              }
            } catch {
              break;
            }
          }
        }

        writeSseEvent(res, 'done', {
          content: finalCleanContent,
          interactionId: result.interactionId || undefined,
          sources: mergedSources,
          images: collectedImages,
          mode,
          specialty,
          tier: isProUser ? 'pro' : 'free',
          useCanvas: false,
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
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: 'Please sign in first to use ZYROAI.', code: 'auth_required' });
      return;
    }
    const body = req.body ?? {};
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject : 'auto';
    const level = typeof body.level === 'string' ? body.level : 'high_school';
    const mode = body.mode === 'standard' ? 'standard' : 'deep';
    if (!canUseAssistantMode(mode, isProActive(authUser))) {
      res.status(403).json({
        error: 'ZYROAI Pro subscription is required to use Pro mode. Please upgrade to continue.',
        code: 'pro_required',
      });
      return;
    }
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
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay?.(true);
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

  // SEO endpoints for Google, Microsoft Bing, and social link crawlers
  const getRequestSiteOrigin = (req: Request): string | null =>
    resolveSiteOrigin({
      publicSiteUrl: process.env.PUBLIC_SITE_URL,
      appUrl: process.env.APP_URL,
      forwardedProto: req.get('x-forwarded-proto'),
      host: req.get('host'),
    });

  app.get('/robots.txt', (req: Request, res: Response) => {
    res.type('text/plain').send(buildRobotsTxt(getRequestSiteOrigin(req)));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = getRequestSiteOrigin(req);
    if (!origin) {
      res.status(404).type('text/plain').send('Site URL not configured');
      return;
    }
    res.type('application/xml').send(buildSitemapXml(origin, new Date().toISOString()));
  });

  // Mount Vite middleware in dev, or serve static dist in production
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (fs.existsSync(path.join(__dirname, 'dist', 'index.html')) &&
      process.env.DISABLE_HMR === undefined &&
      process.argv.includes('--prod'));
  if (isProd) {
    const distPath = path.join(__dirname, 'dist');
    const cachedIndexHtml = fs.readFileSync(path.join(distPath, 'index.html'), 'utf8');
    app.get('/', (req: Request, res: Response) => {
      res.type('text/html').send(injectAbsoluteSeoUrls(cachedIndexHtml, getRequestSiteOrigin(req)));
    });
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      res.type('text/html').send(injectAbsoluteSeoUrls(cachedIndexHtml, getRequestSiteOrigin(req)));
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
    // Non-blocking warmup so the first real user avoids cold TLS/connection latency
    if (process.env.GEMINI_API_KEY) {
      ai.interactions
        .create({
          model: CHAT_MODEL_FAST,
          input: 'hi',
          generation_config: { thinking_level: 'minimal' },
          store: false,
        })
        .catch(() => {});
    }
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
