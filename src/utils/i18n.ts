export type UiLang = 'en' | 'km';

export const UI_LANG_STORAGE_KEY = 'zyroai_ui_lang';

export function readStoredUiLang(): UiLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(UI_LANG_STORAGE_KEY);
    return saved === 'km' ? 'km' : 'en';
  } catch {
    return 'en';
  }
}

export function writeStoredUiLang(lang: UiLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface FeatureCopy {
  id: string;
  index: string;
  title: string;
  summary: string;
  mascotAlt: string;
  actionLabel: string;
  benefits: readonly string[];
}

export const WELCOME_COPY: Record<
  UiLang,
  {
    navPreview: string;
    navFeatures: string;
    navPricing: string;
    navSignIn: string;
    navOpenChat: string;
    heroLine1: string;
    heroHighlight: string;
    heroDesc: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trustItems: readonly [string, string, string];
    previewAnnotation: string;
    previewSubtitle: string;
    previewReadyTitle: string;
    previewReadyBody: string;
    previewOpenLive: string;
    previewDesktop: string;
    previewMobile: string;
    previewTabs: {
      overview: { label: string };
      code: { label: string; count: string };
      images: { label: string; count: string };
      writing: { label: string };
      quiz: { label: string; count: string };
      security: { label: string; count: string };
    };
    overviewStats: readonly { label: string; value: string; note: string }[];
    overviewCapTitle: string;
    overviewCapNote: string;
    overviewCaps: readonly string[];
    overviewQuickTitle: string;
    overviewQuickBody: string;
    overviewQuickLabels: { code: string; art: string; shield: string };
    codePreviewLabel: string;
    codePreviewTitle: string;
    codePreviewDesc: string;
    codePreviewBtn: string;
    imagePreviewKicker: string;
    imagePreviewTitle: string;
    imagePreviewBody: string;
    imageRatios: readonly { ratio: string; use: string }[];
    writingBeforeLabel: string;
    writingBeforeText: string;
    writingAfterLabel: string;
    writingAfterText: string;
    quizHintFront: string;
    quizHintBack: string;
    quizNextBtn: string;
    quizDemoCards: readonly { q: string; a: string }[];
    securityItems: readonly { title: string; detail: string; level: string }[];
    featuresKicker: string;
    featuresHeading: string;
    featuresSub: string;
    specialistLabel: string;
    freeIncludedLabel: string;
    features: readonly FeatureCopy[];
    pricingHeading: string;
    pricingSub: string;
    starterLabel: string;
    starterPeriod: string;
    starterBtn: string;
    starterFeatures: readonly string[];
    proLabel: string;
    proPriceNote: string;
    proBtn: string;
    proBenefits: readonly string[];
    footerLangLabel: string;
  }
> = {
  en: {
    navPreview: 'Preview',
    navFeatures: 'Features',
    navPricing: 'Pricing',
    navSignIn: 'Sign In',
    navOpenChat: 'Open Chat',
    heroLine1: 'One smart AI workspace for ',
    heroHighlight: 'coding, visuals, and study',
    heroDesc:
      'Build live websites, create images and brand logos, polish writing, study with interactive quizzes, translate with phonetics, and audit code security — in English, Khmer, and any language.',
    ctaPrimary: 'Start Chatting',
    ctaSecondary: 'Try Code & Web Builder',
    trustItems: [
      'Free tier included',
      'Works in English, Khmer & multilingual',
      'Instant ABA KHQR Pro upgrade',
    ],
    previewAnnotation: 'Click any mode to preview live',
    previewSubtitle: 'Workspace Preview',
    previewReadyTitle: 'Ready in chat',
    previewReadyBody: 'Switch modes anytime in the composer bar without losing context.',
    previewOpenLive: 'Open live',
    previewDesktop: 'Desktop',
    previewMobile: 'Mobile',
    previewTabs: {
      overview: { label: 'Overview' },
      code: { label: 'Code & Web', count: 'HTML' },
      images: { label: 'Image Studio', count: '4 sizes' },
      writing: { label: 'Writing' },
      quiz: { label: 'Quiz Cards', count: 'Interactive' },
      security: { label: 'Security', count: 'Audit' },
    },
    overviewStats: [
      { label: 'Specialist Modes', value: '6', note: 'Auto to Security' },
      { label: 'Web Preview', value: 'Live', note: 'Desktop & Mobile' },
      { label: 'Image Ratios', value: '4', note: '1:1, 3:4, 4:3, 16:9' },
      { label: 'Audit Passes', value: '2x', note: 'Syntax & Security' },
    ],
    overviewCapTitle: 'Built-in workspace capabilities',
    overviewCapNote: 'All included',
    overviewCaps: [
      'Code & Live Website Preview',
      'Image & Brand Logo Generation',
      'Khmer & Multilingual Writing',
      'Quizzes, Flashcards & Math',
      'Security & Vulnerability Audit',
    ],
    overviewQuickTitle: 'Start with any specialist',
    overviewQuickBody: 'Pick a mode below to jump right into a live sample inside this frame.',
    overviewQuickLabels: { code: 'Code', art: 'Art', shield: 'Shield' },
    codePreviewLabel: 'Live preview',
    codePreviewTitle: 'Cafe Angkor',
    codePreviewDesc: 'Fresh roasted daily in Phnom Penh.',
    codePreviewBtn: 'View Menu',
    imagePreviewKicker: 'Smart art direction & aspect ratios',
    imagePreviewTitle: 'Describe what you want once — download clean high-resolution art.',
    imagePreviewBody:
      'Choose square icons, tall posters, product cards, or widescreen banners automatically. Tap Retry to explore another style or Save to keep it.',
    imageRatios: [
      { ratio: '1:1', use: 'Logo & Icon' },
      { ratio: '3:4', use: 'Poster' },
      { ratio: '4:3', use: 'Feature Card' },
      { ratio: '16:9', use: 'Banner' },
    ],
    writingBeforeLabel: 'Original draft',
    writingBeforeText:
      '“hi team i want ask if we can move meeting to friday because im not finish the website design yet thanks”',
    writingAfterLabel: 'Polished professional version',
    writingAfterText:
      '“Hi team, could we move our meeting to Friday? I’m finalizing the website design and want to share a complete update. Thank you!”',
    quizHintFront: 'Question — click to flip',
    quizHintBack: 'Answer — click to flip back',
    quizNextBtn: 'Next sample card',
    quizDemoCards: [
      {
        q: 'Which HTTP header helps prevent clickjacking inside third-party iframes?',
        a: 'Content-Security-Policy (frame-ancestors) or X-Frame-Options: DENY / SAMEORIGIN.',
      },
      {
        q: 'Why should SQL queries always use parameterized placeholders?',
        a: 'They keep user input separate from SQL syntax so attackers cannot inject arbitrary commands.',
      },
    ],
    securityItems: [
      {
        title: 'Parameterized SQL queries enforced',
        detail: 'Prevents SQL injection across login, billing, and search routes.',
        level: 'Protected',
      },
      {
        title: 'Sandboxed HTML preview iframe',
        detail: 'Generated web apps run safely without access to session storage.',
        level: 'Protected',
      },
      {
        title: 'Webhook HMAC signature verification',
        detail: 'Payments are verified before activating any Pro subscription.',
        level: 'Verified',
      },
      {
        title: 'Server-side Pro access gate',
        detail: 'High-depth Pro reasoning requires an active verified plan.',
        level: 'Enforced',
      },
    ],
    featuresKicker: 'Specialist assistants',
    featuresHeading: 'Six friendly helpers built for real everyday work',
    featuresSub:
      'Each mode pairs a dedicated character with tailored prompts, tools, and output formats so you get accurate results faster.',
    specialistLabel: 'Specialist mode',
    freeIncludedLabel: 'Included on Free tier',
    features: [
      {
        id: 'code-web',
        index: '01',
        title: 'Code & Live Website Builder',
        summary:
          'Generate production-ready single-file websites, apps, and algorithms with an instant sandboxed preview window.',
        mascotAlt: 'Cute robot mascot wearing glasses working on a laptop beside UI browser cards',
        actionLabel: 'Open Code Mode',
        benefits: [
          'Generates complete HTML, CSS, and interactive JavaScript pages ready to open in any browser.',
          'Instant Live Preview toggle with Desktop and Mobile frame switching and fullscreen view.',
          'Download generated sites as standalone index.html or scalable SVG files in one click.',
          'Two-pass code accuracy check catches syntax bugs, broken imports, and edge cases early.',
          'Supports Python, TypeScript, React, SQL, C++, Java, PHP, and shell scripting with clear explanations.',
          'Refactors messy legacy functions into clean, modular, documented code with test cases.',
        ],
      },
      {
        id: 'image-studio',
        index: '02',
        title: 'AI Image & Brand Logo Studio',
        summary:
          'Create custom artwork, product visuals, posters, and clean vector-style logos straight inside your conversation.',
        mascotAlt: 'Cute white cat artist mascot holding a wooden paintbrush beside a framed mountain painting',
        actionLabel: 'Start Creating',
        benefits: [
          'Smart art-director prompt expansion turns short ideas into detailed studio-grade descriptions.',
          'Automatic aspect ratio selection for 1:1 logos, 3:4 posters, 4:3 cards, and 16:9 banners.',
          'High-definition generation with multi-engine fallback so visual requests always deliver a crisp result.',
          'One-click Save to download finished images directly to your phone or desktop.',
          'Built-in Retry button to regenerate fresh artistic variations without retyping your prompt.',
          'Clean layered vector SVG fallback for brand marks, icons, and crisp geometric emblems.',
        ],
      },
      {
        id: 'writing-studio',
        index: '03',
        title: 'Writing & Document Studio',
        summary:
          'Turn rough notes, emails, essays, and PDF documents into clear, persuasive prose in any tone or language.',
        mascotAlt: 'Cute lavender owl mascot holding a fountain pen beside stacked notebooks',
        actionLabel: 'Draft with AI',
        benefits: [
          'Fixes grammar, spelling, clarity, and sentence rhythm without losing your personal voice.',
          'Switches smoothly between formal business, academic, friendly, and executive tones.',
          'Drafts proposals, client emails, cover letters, reports, speeches, and social announcements.',
          'Summarizes long uploaded PDFs, articles, and meeting notes into structured key takeaways.',
          'Formats complex explanations with clean headings, comparison tables, and step-by-step outlines.',
          'Writes fluent Khmer and English side by side with natural phrasing and crisp readability.',
        ],
      },
      {
        id: 'quiz-tutor',
        index: '04',
        title: 'Quiz, Flashcards & Study Coach',
        summary:
          'Master exams faster by turning photos, textbooks, and notes into interactive practice quizzes and flip cards.',
        mascotAlt: 'Cute bear mascot wearing a graduation cap holding flashcards and a glowing lightbulb',
        actionLabel: 'Practice Now',
        benefits: [
          'Generates interactive multiple-choice quizzes with instant feedback and answer explanations.',
          'Builds flippable study flashcards for vocabulary, definitions, formulas, and exam revision.',
          'Solves math, physics, and chemistry problems step by step with properly typeset equations.',
          'Upload a photo of a worksheet or notebook page to receive guided hints and worked solutions.',
          'Adapts explanation difficulty from beginner intuition up to university-level proofs.',
          'Tracks your study flow inside each conversation so follow-up questions keep full context.',
        ],
      },
      {
        id: 'translate-data',
        index: '05',
        title: 'Translate, Voice & Data Analyst',
        summary:
          'Bridge languages naturally with pronunciation guides, speak hands-free, and turn raw CSV tables into answers.',
        mascotAlt: 'Cute penguin mascot holding a mini world globe beside a pastel bar chart tablet',
        actionLabel: 'Explore Mode',
        benefits: [
          'Translates across Khmer, English, Chinese, Japanese, Korean, Thai, French, and more.',
          'Includes IPA pronunciation guides and Khmer phonetic reading hints for faster speaking practice.',
          'Built-in voice microphone input lets you dictate questions naturally without typing.',
          'Analyzes uploaded CSV and spreadsheet tables to spot trends, totals, anomalies, and summaries.',
          'Writes clean Excel, Google Sheets, and SQL formulas tailored to your exact column structure.',
          'Explains idioms, polite registers, and cultural context instead of stiff word-for-word translation.',
        ],
      },
      {
        id: 'security-shield',
        index: '06',
        title: 'Security Shield & Website Audit',
        summary:
          'Inspect snippets, APIs, and full websites for vulnerabilities with prioritized fixes and hardened replacement code.',
        mascotAlt: 'Cute mint guardian puppy mascot holding an emerald shield with a white checkmark',
        actionLabel: 'Run Security Check',
        benefits: [
          'Flags SQL injection, XSS, CSRF, broken authentication, and insecure API route patterns.',
          'Detects accidentally pasted secrets, weak token handling, and missing input validation.',
          'Ranks findings clearly from Critical to Low so you know exactly which risk to fix first.',
          'Delivers copy-ready hardened replacement code alongside every vulnerability explanation.',
          'Reviews CORS policies, HTTP security headers, rate limits, and Firestore access rules.',
          'Protects account privacy with salted password hashing, session verification, and Pro access gates.',
        ],
      },
    ],
    pricingHeading: 'Simple plans, pay with ABA KHQR',
    pricingSub:
      'Start free with all six specialist modes. Upgrade anytime for deeper reasoning and priority checks.',
    starterLabel: 'Starter',
    starterPeriod: 'forever',
    starterBtn: 'Start Free',
    starterFeatures: [
      'Unlimited access to Auto, Code, Writing, Quiz, Translate & Data, and Security modes',
      'Free AI image generation, brand logo drafts, and retry variations',
      'Live HTML/CSS/JS website preview with Desktop and Mobile switcher',
      'Voice dictation and file or photo uploads inside chat',
      'Persistent account history synced across sessions',
    ],
    proLabel: 'ZYROAI Pro',
    proPriceNote: '/ month · or $25 for 6 mo · $48 / year',
    proBtn: 'Upgrade with ABA KHQR',
    proBenefits: [
      'Stronger Pro AI brain with deeper step-by-step reasoning across coding, math, and research.',
      'Priority website security audits and multi-file PDF/code analysis with automatic syntax verification.',
      'Exact geometric & scientific infographic generation with interactive quizzes and flashcards.',
      'Glowing PRO ring badge on your profile logo across the workspace.',
      'Instant automated activation once your ABA KHQR payment is verified.',
    ],
    footerLangLabel: 'English & ខ្មែរ',
  },
  km: {
    navPreview: 'មើលសាកល្បង',
    navFeatures: 'មុខងារ',
    navPricing: 'តម្លៃ',
    navSignIn: 'ចូលគណនី',
    navOpenChat: 'បើកការសន្ទនា',
    heroLine1: 'កន្លែងធ្វើការ AI ឆ្លាតវៃតែមួយសម្រាប់ ',
    heroHighlight: 'សរសេរកូដ រូបភាព និងការសិក្សា',
    heroDesc:
      'បង្កើតវេបសាយមើលផ្ទាល់ បង្កើតរូបភាព និងឡូហ្គោ កែសម្រួលសំណេរ ហាត់លំហាត់ Quiz បកប្រែភាសាមានសូរអាន និងត្រួតពិនិត្យសុវត្ថិភាពកូដ — ទាំងភាសាខ្មែរ អង់គ្លេស និងច្រើនភាសាទៀត។',
    ctaPrimary: 'ចាប់ផ្ដើមសន្ទនា',
    ctaSecondary: 'សាកល្បងសរសេរកូដ និងវេបសាយ',
    trustItems: [
      'មានកញ្ចប់ឥតគិតថ្លៃ',
      'ប្រើបានទាំងខ្មែរ អង់គ្លេស និងច្រើនភាសា',
      'ដំឡើង Pro ភ្លាមៗតាម ABA KHQR',
    ],
    previewAnnotation: 'ចុចលើមុខងារណាមួយដើម្បីមើលផ្ទាល់',
    previewSubtitle: 'ទិដ្ឋភាពសាកល្បង',
    previewReadyTitle: 'រួចរាល់ក្នុងការសន្ទនា',
    previewReadyBody: 'ប្ដូរមុខងារបានគ្រប់ពេលក្នុងប្រអប់វាយអត្ថបទ ដោយមិនបាត់បង់បរិបទចាស់។',
    previewOpenLive: 'បើកប្រើផ្ទាល់',
    previewDesktop: 'កុំព្យូទ័រ',
    previewMobile: 'ទូរសព្ទ',
    previewTabs: {
      overview: { label: 'ទិដ្ឋភាពទូទៅ' },
      code: { label: 'កូដ និងវេបសាយ', count: 'HTML' },
      images: { label: 'បង្កើតរូបភាព', count: '4 ទំហំ' },
      writing: { label: 'សំណេរ' },
      quiz: { label: 'កាត Quiz', count: 'អន្តរកម្ម' },
      security: { label: 'សុវត្ថិភាព', count: 'ត្រួតពិនិត្យ' },
    },
    overviewStats: [
      { label: 'មុខងារជំនាញ', value: '6', note: 'ពី Auto ដល់ Security' },
      { label: 'មើលវេបសាយផ្ទាល់', value: 'Live', note: 'កុំព្យូទ័រ និងទូរសព្ទ' },
      { label: 'ទំហំរូបភាព', value: '4', note: '1:1, 3:4, 4:3, 16:9' },
      { label: 'ការពិនិត្យកូដ', value: '2x', note: 'Syntax & Security' },
    ],
    overviewCapTitle: 'សមត្ថភាពសំខាន់ៗដែលមានស្រាប់',
    overviewCapNote: 'រួមបញ្ចូលទាំងអស់',
    overviewCaps: [
      'សរសេរកូដ និងមើលវេបសាយផ្ទាល់',
      'បង្កើតរូបភាព និងឡូហ្គោម៉ាកយីហោ',
      'សំណេរខ្មែរ និងពហុភាសា',
      'Quiz, Flashcards និងគណិតវិទ្យា',
      'ត្រួតពិនិត្យសុវត្ថិភាពកូដ និងវេបសាយ',
    ],
    overviewQuickTitle: 'ចាប់ផ្ដើមជាមួយជំនាញណាមួយ',
    overviewQuickBody: 'ចុចជ្រើសមុខងារខាងក្រោមដើម្បីមើលឧទាហរណ៍ផ្ទាល់នៅក្នុងផ្ទាំងនេះ។',
    overviewQuickLabels: { code: 'កូដ', art: 'រូបភាព', shield: 'សុវត្ថិភាព' },
    codePreviewLabel: 'មើលផ្ទាល់',
    codePreviewTitle: 'កាហ្វេអង្គរ',
    codePreviewDesc: 'លីងកាហ្វេថ្មីៗរៀងរាល់ថ្ងៃនៅភ្នំពេញ។',
    codePreviewBtn: 'មើលម៉ឺនុយ',
    imagePreviewKicker: 'រៀបចំ Prompt និងទំហំរូបភាពស្វ័យប្រវត្តិ',
    imagePreviewTitle: 'រៀបរាប់អ្វីដែលបងចង់បានម្ដង — ទាញយករូបភាពច្បាស់ៗភ្លាមៗ។',
    imagePreviewBody:
      'ជ្រើសទំហំឡូហ្គោការ៉េ ប៉ូស្ទ័របញ្ឈរ កាតផ្សព្វផ្សាយ ឬបដាទទឹងដោយស្វ័យប្រវត្តិ។ ចុច Retry ដើម្បីបង្កើតម៉ូដថ្មី ឬ Save ដើម្បីរក្សាទុក។',
    imageRatios: [
      { ratio: '1:1', use: 'ឡូហ្គោ និងរូបតំណាង' },
      { ratio: '3:4', use: 'ប៉ូស្ទ័រ' },
      { ratio: '4:3', use: 'កាតមុខងារ' },
      { ratio: '16:9', use: 'បដាផ្សព្វផ្សាយ' },
    ],
    writingBeforeLabel: 'សេចក្ដីព្រាងដើម',
    writingBeforeText:
      '«សួស្ដីក្រុម ខ្ញុំចង់សុំលើកពេលប្រជុំទៅថ្ងៃសុក្រ ព្រោះខ្ញុំធ្វើឌីហ្សាញវេបសាយអត់ទាន់ហើយ អរគុណ»',
    writingAfterLabel: 'អត្ថបទដែលកែសម្រួលរួចស្អាត',
    writingAfterText:
      '«សួស្ដីបងប្អូនក្នុងក្រុម តើយើងអាចផ្លាស់ប្ដូរការប្រជុំទៅថ្ងៃសុក្របានទេ? ខ្ញុំកំពុងបញ្ចប់ការរចនាវេបសាយ ដើម្បីយកមកបង្ហាញឱ្យបានពេញលេញ។ សូមអរគុណ!»',
    quizHintFront: 'សំណួរ — ចុចដើម្បីបើកចម្លើយ',
    quizHintBack: 'ចម្លើយ — ចុចដើម្បីត្រឡប់ទៅសំណួរ',
    quizNextBtn: 'កាតឧទាហរណ៍បន្ទាប់',
    quizDemoCards: [
      {
        q: 'តើ HTTP header ណាដែលជួយការពារការវាយប្រហារ clickjacking ក្នុង iframe របស់គេ?',
        a: 'Content-Security-Policy (frame-ancestors) ឬ X-Frame-Options: DENY / SAMEORIGIN។',
      },
      {
        q: 'ហេតុអ្វីបានជាការសរសេរ SQL ត្រូវប្រើ parameterized placeholders ជានិច្ច?',
        a: 'ដើម្បីបំបែកទិន្នន័យអ្នកប្រើចេញពីកូដ SQL កុំឱ្យអ្នកវាយប្រហារបញ្ចូលពាក្យបញ្ជាអាក្រក់បាន។',
      },
    ],
    securityItems: [
      {
        title: 'បង្ខំប្រើ Parameterized SQL queries',
        detail: 'ការពារការវាយប្រហារ SQL injection លើប្រព័ន្ធចូលគណនី ទូទាត់ និងស្វែងរក។',
        level: 'បានការពារ',
      },
      {
        title: 'Sandboxed HTML preview iframe',
        detail: 'វេបសាយដែល AI បង្កើតដំណើរការដោយសុវត្ថិភាព មិនអាចប៉ះពាល់ទិន្នន័យគណនីបានទេ។',
        level: 'បានការពារ',
      },
      {
        title: 'ផ្ទៀងផ្ទាត់ហត្ថលេខា Webhook HMAC',
        detail: 'រាល់ការបង់ប្រាក់ត្រូវបានផ្ទៀងផ្ទាត់យ៉ាងតឹងរ៉ឹងមុនបើកគណនី Pro។',
        level: 'បានផ្ទៀងផ្ទាត់',
      },
      {
        title: 'ចាក់សោមុខងារ Pro នៅលើ Server',
        detail: 'ការវិភាគកម្រិតខ្ពស់ Pro តម្រូវឱ្យមានកញ្ចប់បង់ប្រាក់សកម្មពិតប្រាកដ។',
        level: 'បានអនុវត្ត',
      },
    ],
    featuresKicker: 'ជំនួយការជំនាញទាំង 6',
    featuresHeading: 'តុក្កតាជំនួយការទាំង 6 សម្រាប់ការងារប្រចាំថ្ងៃ',
    featuresSub:
      'មុខងារនីមួយៗមានតួអង្គផ្ទាល់ខ្លួន និងការរៀបចំចម្លើយច្បាស់លាស់ ដើម្បីឱ្យបងទទួលបានលទ្ធផលល្អ និងលឿនបំផុត។',
    specialistLabel: 'មុខងារជំនាញ',
    freeIncludedLabel: 'ប្រើបានលើកញ្ចប់ឥតគិតថ្លៃ',
    features: [
      {
        id: 'code-web',
        index: '01',
        title: 'សរសេរកូដ និងបង្កើតវេបសាយផ្ទាល់',
        summary:
          'បង្កើតវេបសាយ HTML/CSS/JS ពេញលេញ កម្មវិធី និងអាល់ហ្គោរីត ដោយមានផ្ទាំងមើលលទ្ធផលផ្ទាល់ភ្លាមៗ។',
        mascotAlt: 'តុក្កតារ៉ូបូតពាក់វ៉ែនតាកំពុងសរសេរកូដលើកុំព្យូទ័រយួរដៃ',
        actionLabel: 'បើកមុខងារកូដ',
        benefits: [
          'បង្កើតទំព័រ HTML, CSS និង JavaScript អន្តរកម្មពេញលេញ អាចបើកប្រើបានលើគ្រប់កម្មវិធីរុករក។',
          'បិទ/បើក Live Preview ភ្លាមៗ ប្ដូរទំហំ Desktop និង Mobile ព្រមទាំងពង្រីកពេញអេក្រង់។',
          'ទាញយកវេបសាយជាឯកសារ index.html ឬ SVG បានក្នុងការចុចតែម្ដង។',
          'ត្រួតពិនិត្យកូដ 2 ដងដោយស្វ័យប្រវត្តិ ដើម្បីចាប់កំហុស Syntax និង import ដែលខូច។',
          'គាំទ្រ Python, TypeScript, React, SQL, C++, Java, PHP និង Shell ជាមួយការពន្យល់ច្បាស់ៗ។',
          'ជួយរៀបចំកូដចាស់ដែលរញ៉េរញ៉ៃឱ្យស្អាត ងាយអាន និងមានករណីសាកល្បង (test cases)។',
        ],
      },
      {
        id: 'image-studio',
        index: '02',
        title: 'បង្កើតរូបភាព និងឡូហ្គោ AI',
        summary:
          'រចនារូបភាពសិល្បៈ រូបផលិតផល ប៉ូស្ទ័រ និងឡូហ្គោស្អាតៗដោយផ្ទាល់នៅក្នុងប្រអប់សន្ទនា។',
        mascotAlt: 'តុក្កតាឆ្មាវិចិត្រករកាន់ជក់គូររូបក្បែរផ្ទាំងគំនូរភ្នំ',
        actionLabel: 'ចាប់ផ្ដើមបង្កើតរូប',
        benefits: [
          'ពង្រីកគំនិតខ្លីៗឱ្យក្លាយជាការពិពណ៌នារចនាកម្រិតស្ទូឌីយោដោយស្វ័យប្រវត្តិ។',
          'ជ្រើសទំហំរូបត្រូវកាលៈទេសៈ៖ ឡូហ្គោ 1:1 ប៉ូស្ទ័រ 3:4 កាត 4:3 និងបដា 16:9។',
          'ប្រព័ន្ធបង្កើតរូបច្បាស់ជាមួយម៉ាស៊ីនបម្រុងច្រើនជាន់ ធានាថាទទួលបានរូបភាពស្អាតជានិច្ច។',
          'ចុច Save ម្ដងដើម្បីទាញយករូបភាពទុកក្នុងទូរសព្ទ ឬកុំព្យូទ័រ។',
          'មានប៊ូតុង Retry បង្កើតម៉ូដថ្មីផ្សេងទៀតដោយមិនបាច់វាយ Prompt ឡើងវិញ។',
          'បង្កើតឡូហ្គោ និងរូបតំណាង Vector SVG ច្បាស់មិនបែកក្រឡាពេលពង្រីក។',
        ],
      },
      {
        id: 'writing-studio',
        index: '03',
        title: 'សំណេរ និងកែសម្រួលឯកសារ',
        summary:
          'បម្លែងកំណត់ត្រា អ៊ីមែល អត្ថបទ និងឯកសារ PDF ឱ្យក្លាយជាសំណេរច្បាស់លាស់ ប្រកបដោយវិជ្ជាជីវៈ។',
        mascotAlt: 'តុក្កតាទីទុយពណ៌ស្វាយកាន់ប៊ិកទឹកថ្នាំក្បែរសៀវភៅកត់ត្រា',
        actionLabel: 'សរសេរជាមួយ AI',
        benefits: [
          'កែវេយ្យាករណ៍ អក្ខរាវិរុទ្ធ និងលំហូរប្រយោគឱ្យរលូនដោយរក្សាស្ទីលដើមរបស់បង។',
          'ប្ដូរទឹកដមភាសាបានងាយស្រួល៖ ផ្លូវការ ការងារ សិក្សា ឬមិត្តភាព។',
          'ព្រាងសំណើរគម្រោង អ៊ីមែលអតិថិជន លិខិតសុំការងារ របាយការណ៍ និងសុន្ទរកថា។',
          'សង្ខេបឯកសារ PDF វែងៗ អត្ថបទ និងកំណត់ហេតុប្រជុំទៅជាចំណុចសំខាន់ៗ។',
          'រៀបចំអត្ថបទមានចំណងជើង តារាងប្រៀបធៀប និងជំហានច្បាស់លាស់ងាយអាន។',
          'សរសេរភាសាខ្មែរ និងអង់គ្លេសទន្ទឹមគ្នាបានយ៉ាងស្អាត និងធម្មជាតិ។',
        ],
      },
      {
        id: 'quiz-tutor',
        index: '04',
        title: 'Quiz កាតទន្ទេញ និងគ្រូបង្រៀន',
        summary:
          'ត្រៀមប្រឡងបានលឿនជាងមុនដោយបម្លែងរូបថត មេរៀន និងកំណត់ត្រាទៅជា Quiz និង Flashcards អន្តរកម្ម។',
        mascotAlt: 'តុក្កតាខ្លាឃ្មុំពាក់មួកបញ្ចប់ការសិក្សាកាន់កាតសិក្សានិងអំពូលភ្លើង',
        actionLabel: 'ហាត់រៀនឥឡូវ',
        benefits: [
          'បង្កើតសំណួរពហុជ្រើសរើស Quiz មានការបង្ហាញចម្លើយត្រូវ និងការពន្យល់ភ្លាមៗ។',
          'បង្កើតកាតទន្ទេញ Flashcards ចុចបើកមើលចម្លើយសម្រាប់ពាក្យ រូបមន្ត និងនិយមន័យ។',
          'ដោះស្រាយលំហាត់គណិតវិទ្យា រូបវិទ្យា និងគីមីវិទ្យាតាមជំហានជាមួយរូបមន្តច្បាស់ៗ។',
          'ផ្ទុករូបថតសន្លឹកលំហាត់ ឬសៀវភៅ ដើម្បីឱ្យ AI ណែនាំវិធីដោះស្រាយលម្អិត។',
          'សម្របកម្រិតការពន្យល់ពីកម្រិតដំបូង រហូតដល់កម្រិតសាកលវិទ្យាល័យ។',
          'ចងចាំដំណើរការសិក្សាក្នុងសន្ទនា ដើម្បីងាយស្រួលសួរបន្ត។',
        ],
      },
      {
        id: 'translate-data',
        index: '05',
        title: 'បកប្រែភាសា សំឡេង និងទិន្នន័យ',
        summary:
          'បកប្រែភាសាដោយធម្មជាតិ មានការណែនាំការអាន និយាយដោយសំឡេង និងវិភាគតារាង CSV បានលឿន។',
        mascotAlt: 'តុក្កតាភេនឃ្វីនកាន់ផែនដីតូចក្បែរតារាងក្រាហ្វ',
        actionLabel: 'សាកល្បងមុខងារ',
        benefits: [
          'បកប្រែរវាងភាសាខ្មែរ អង់គ្លេស ចិន ជប៉ុន កូរ៉េ ថៃ បារាំង និងភាសាផ្សេងៗទៀត។',
          'បន្ថែមសូរអាន IPA និងការអានជាអក្សរខ្មែរ ជួយហាត់និយាយបានត្រឹមត្រូវ។',
          'មានមីក្រូហ្វូននិយាយផ្ទាល់ មិនចាំបាច់វាយអត្ថបទយូរ។',
          'វិភាគឯកសារ CSV និងតារាងទិន្នន័យ ដើម្បីរកនិន្នាការ ផលបូក និងចំណុចខុសប្រក្រតី។',
          'សរសេររូបមន្ត Excel, Google Sheets និង SQL ត្រូវតាមជួរឈររបស់បង។',
          'ពន្យល់សុភាសិត កម្រិតគួរសម និងបរិបទវប្បធម៌ មិនមែនបកប្រែតាមពាក្យរឹងៗទេ។',
        ],
      },
      {
        id: 'security-shield',
        index: '06',
        title: 'ខែលសុវត្ថិភាព និងពិនិត្យវេបសាយ',
        summary:
          'ពិនិត្យកូដ API និងវេបសាយដើម្បីរកចំណុចខ្សោយ ព្រមទាំងផ្ដល់កូដជួសជុលរឹងមាំស្រាប់។',
        mascotAlt: 'តុក្កតាកូនឆ្កែពណ៌បៃតងកាន់ខែលសុវត្ថិភាពមានសញ្ញាធីក',
        actionLabel: 'ពិនិត្យសុវត្ថិភាព',
        benefits: [
          'រកឃើញចំណុចខ្សោយ SQL Injection, XSS, CSRF, បញ្ហា Auth និង API មិនមានសុវត្ថិភាព។',
          'ចាប់សញ្ញាសម្ងាត់/API keys ដែលភ្លេចបិទភ្ជាប់ ឬការផ្ទៀងផ្ទាត់ទិន្នន័យខ្វះខាត។',
          'រៀបលំដាប់ហានិភ័យពីធ្ងន់ធ្ងរ (Critical) ដល់ទាប (Low) ដើម្បីដោះស្រាយមុនគេ។',
          'ផ្ដល់កូដថ្មីដែលមានសុវត្ថិភាពរួចស្រេចសម្រាប់ចម្លងយកទៅប្រើ។',
          'ត្រួតពិនិត្យ CORS, HTTP Security Headers, Rate Limits និងច្បាប់ Firestore។',
          'ការពារគណនីដោយ hash ពាក្យសម្ងាត់ ផ្ទៀងផ្ទាត់ Session និងចាក់សោសិទ្ធិ Pro។',
        ],
      },
    ],
    pricingHeading: 'កញ្ចប់សាមញ្ញ បង់ប្រាក់តាម ABA KHQR',
    pricingSub:
      'ចាប់ផ្ដើមឥតគិតថ្លៃជាមួយមុខងារទាំង 6។ ដំឡើងទៅ Pro គ្រប់ពេលសម្រាប់ការវិភាគស៊ីជម្រៅជាងមុន។',
    starterLabel: 'កញ្ចប់ចាប់ផ្ដើម',
    starterPeriod: 'ឥតគិតថ្លៃជារៀងរហូត',
    starterBtn: 'ចាប់ផ្ដើមឥតគិតថ្លៃ',
    starterFeatures: [
      'ប្រើមុខងារ Auto, Code, Writing, Quiz, Translate & Data និង Security ឥតកំណត់',
      'បង្កើតរូបភាព AI ឡូហ្គោ និងចុច Retry បង្កើតម៉ូដថ្មីឥតគិតថ្លៃ',
      'មើលវេបសាយ HTML/CSS/JS ផ្ទាល់ជាមួយប៊ូតុង Desktop និង Mobile',
      'និយាយតាមមីក្រូហ្វូន និងផ្ទុកឯកសារ ឬរូបថតក្នុងការសន្ទនា',
      'រក្សាទុកប្រវត្តិគណនីរបស់បងនៅពេលចូលលើកក្រោយ',
    ],
    proLabel: 'ZYROAI Pro',
    proPriceNote: '/ ខែ · ឬ $25 / 6 ខែ · $48 / 1 ឆ្នាំ',
    proBtn: 'ដំឡើងតាម ABA KHQR',
    proBenefits: [
      'ខួរក្បាល AI Pro ខ្លាំងជាងមុន សម្រាប់គិតស៊ីជម្រៅលើកូដ គណិតវិទ្យា និងស្រាវជ្រាវ។',
      'អាទិភាពពិនិត្យសុវត្ថិភាពវេបសាយ និងវិភាគឯកសារ PDF/កូដច្រើនឯកសារដោយស្វ័យប្រវត្តិ។',
      'បង្កើតដ្យាក្រាមវិទ្យាសាស្ត្រ និងធរណីមាត្រជាក់លាក់ជាមួយ Quiz និង Flashcards។',
      'សញ្ញា PRO ជុំវិញរូបតំណាងគណនីរបស់បងទូទាំងប្រព័ន្ធ។',
      'បើកដំណើរការ Pro ភ្លាមៗដោយស្វ័យប្រវត្តិពេលផ្ទៀងផ្ទាត់ការបង់ប្រាក់ ABA KHQR។',
    ],
    footerLangLabel: 'ខ្មែរ & English',
  },
};

export const SIDEBAR_COPY: Record<
  UiLang,
  {
    closeMenu: string;
    settings: string;
    language: string;
    adminPro: string;
    proActive: string;
    freePlan: string;
    signOut: string;
    signOutConfirm: string;
    switchAccount: string;
    addAccount: string;
    savedAccounts: string;
    activeAccount: string;
    removeAccount: string;
    signIn: string;
    viewPro: string;
    upgradePro: string;
    exitHome: string;
    clearAllAsk: string;
    yes: string;
    no: string;
    clearHistory: string;
    newChat: string;
    searchPlaceholder: string;
    searchLabel: string;
    chatsHeading: string;
    noChats: string;
    noMatches: string;
    deleteBtn: string;
  }
> = {
  en: {
    closeMenu: 'Close menu',
    settings: 'Settings',
    language: 'Language',
    adminPro: 'Admin · Free Pro',
    proActive: 'Pro Active',
    freePlan: 'Free Plan',
    signOut: 'Sign out',
    signOutConfirm: 'Sign out of this account?',
    switchAccount: 'Switch account',
    addAccount: 'Add another account',
    savedAccounts: 'Signed in on this device',
    activeAccount: 'Active',
    removeAccount: 'Remove',
    signIn: 'Sign In',
    viewPro: 'View Pro Plan',
    upgradePro: 'Upgrade to Pro',
    exitHome: 'Exit to Home',
    clearAllAsk: 'Clear all',
    yes: 'Yes',
    no: 'No',
    clearHistory: 'Clear chat history',
    newChat: 'New Chat',
    searchPlaceholder: 'Search chats…',
    searchLabel: 'Search conversations',
    chatsHeading: 'Chats',
    noChats: 'No conversations yet. Ask your first question!',
    noMatches: 'No matching chats found.',
    deleteBtn: 'Delete',
  },
  km: {
    closeMenu: 'បិទម៉ឺនុយ',
    settings: 'ការកំណត់',
    language: 'ភាសា',
    adminPro: 'ម្ចាស់ · Pro ឥតគិតថ្លៃ',
    proActive: 'Pro កំពុងសកម្ម',
    freePlan: 'កញ្ចប់ឥតគិតថ្លៃ',
    signOut: 'ចាកចេញ',
    signOutConfirm: 'ចង់ចាកចេញពីគណនីនេះមែនទេ?',
    switchAccount: 'ប្តូរគណនី',
    addAccount: 'បន្ថែមគណនីផ្សេងទៀត',
    savedAccounts: 'គណនីកំពុងជាប់លើឧបករណ៍នេះ',
    activeAccount: 'កំពុងប្រើ',
    removeAccount: 'ដកចេញ',
    signIn: 'ចូលគណនី',
    viewPro: 'មើលកញ្ចប់ Pro',
    upgradePro: 'ដំឡើងទៅ Pro',
    exitHome: 'ត្រឡប់ទៅទំព័រដើម',
    clearAllAsk: 'លុបទាំងអស់',
    yes: 'បាទ/ចាស',
    no: 'ទេ',
    clearHistory: 'លុបប្រវត្តិសន្ទនា',
    newChat: 'សន្ទនាថ្មី',
    searchPlaceholder: 'ស្វែងរកការសន្ទនា…',
    searchLabel: 'ស្វែងរកការសន្ទនា',
    chatsHeading: 'ការសន្ទនា',
    noChats: 'មិនទាន់មានការសន្ទនាទេ។ សួរសំណួរដំបូងរបស់បង!',
    noMatches: 'រកមិនឃើញការសន្ទនាដែលត្រូវគ្នាទេ។',
    deleteBtn: 'លុប',
  },
};

export const AUTH_COPY: Record<
  UiLang,
  {
    closeLabel: string;
    subtitleLogin: string;
    subtitleRegister: string;
    subtitleAddAccount: string;
    savedAccountsTitle: string;
    savedAccountsHint: string;
    rememberedTitle: string;
    activeBadge: string;
    removeLabel: string;
    orUseAnother: string;
    tabLogin: string;
    tabRegister: string;
    emailLabel: string;
    passwordLabel: string;
    passwordPlaceholderLogin: string;
    passwordPlaceholderRegister: string;
    showPassword: string;
    hidePassword: string;
    submitWait: string;
    submitLogin: string;
    submitRegister: string;
    invalidEmail: string;
    shortPassword: string;
    missingPassword: string;
    existsNotice: string;
    notFoundNotice: string;
    genericError: string;
    sessionError: string;
    networkError: string;
  }
> = {
  en: {
    closeLabel: 'Close sign in dialog',
    subtitleLogin: 'Sign in to your account',
    subtitleRegister: 'Create your account',
    subtitleAddAccount: 'Switch or add another account',
    savedAccountsTitle: 'Signed in on this device',
    savedAccountsHint: 'Tap an account to switch instantly',
    rememberedTitle: 'Previously used emails',
    activeBadge: 'Active',
    removeLabel: 'Remove account from this device',
    orUseAnother: 'Or sign in with another email',
    tabLogin: 'Sign In',
    tabRegister: 'Create Account',
    emailLabel: 'Gmail / Email',
    passwordLabel: 'Password',
    passwordPlaceholderLogin: 'Enter your password',
    passwordPlaceholderRegister: 'Minimum 6 characters',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    submitWait: 'Please wait…',
    submitLogin: 'Sign In',
    submitRegister: 'Create Account & Sign In',
    invalidEmail: 'Please enter a valid Gmail or email address.',
    shortPassword: 'Password must be at least 6 characters.',
    missingPassword: 'Please enter your password.',
    existsNotice: 'This email is already registered. Enter your password to sign in.',
    notFoundNotice: 'No account found for this email yet. Set a password to create one.',
    genericError: 'Could not complete sign in. Please try again.',
    sessionError: 'Could not start your session. Please try again.',
    networkError: 'Network error. Please check your connection and try again.',
  },
  km: {
    closeLabel: 'បិទផ្ទាំងចូលគណនី',
    subtitleLogin: 'ចូលទៅគណនីរបស់បង',
    subtitleRegister: 'បង្កើតគណនីថ្មី',
    subtitleAddAccount: 'ប្តូរ ឬបន្ថែមគណនីផ្សេងទៀត',
    savedAccountsTitle: 'គណនីកំពុងជាប់លើឧបករណ៍នេះ',
    savedAccountsHint: 'ចុចលើគណនីណាមួយដើម្បីប្តូរភ្លាមៗ',
    rememberedTitle: 'អ៊ីមែលធ្លាប់ប្រើលើឧបករណ៍នេះ',
    activeBadge: 'កំពុងប្រើ',
    removeLabel: 'ដកគណនីចេញពីឧបករណ៍នេះ',
    orUseAnother: 'ឬចូលគណនីផ្សេងទៀត',
    tabLogin: 'ចូលគណនី',
    tabRegister: 'បង្កើតគណនី',
    emailLabel: 'Gmail / អ៊ីមែល',
    passwordLabel: 'ពាក្យសម្ងាត់',
    passwordPlaceholderLogin: 'វាយពាក្យសម្ងាត់របស់បង',
    passwordPlaceholderRegister: 'យ៉ាងតិច 6 តួអក្សរ',
    showPassword: 'បង្ហាញពាក្យសម្ងាត់',
    hidePassword: 'លាក់ពាក្យសម្ងាត់',
    submitWait: 'សូមរង់ចាំ…',
    submitLogin: 'ចូលគណនី',
    submitRegister: 'បង្កើតគណនី និងចូលភ្លាម',
    invalidEmail: 'សូមបញ្ចូល Gmail ឬអ៊ីមែលឱ្យបានត្រឹមត្រូវ។',
    shortPassword: 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ។',
    missingPassword: 'សូមបញ្ចូលពាក្យសម្ងាត់របស់បង។',
    existsNotice: 'អ៊ីមែលនេះបានចុះឈ្មោះរួចហើយ។ សូមវាយពាក្យសម្ងាត់ដើម្បីចូល។',
    notFoundNotice: 'មិនទាន់មានគណនីសម្រាប់អ៊ីមែលនេះទេ។ កំណត់ពាក្យសម្ងាត់ដើម្បីបង្កើតថ្មី។',
    genericError: 'មិនអាចចូលគណនីបានទេ។ សូមព្យាយាមម្ដងទៀត។',
    sessionError: 'មិនអាចចាប់ផ្ដើម Session បានទេ។ សូមព្យាយាមម្ដងទៀត។',
    networkError: 'បញ្ហាបណ្ដាញអ៊ីនធឺណិត។ សូមពិនិត្យការតភ្ជាប់ហើយព្យាយាមម្ដងទៀត។',
  },
};
