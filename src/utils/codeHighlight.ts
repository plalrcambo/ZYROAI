export type CodeTokenType =
  | 'plain'
  | 'keyword'
  | 'security'
  | 'string'
  | 'number'
  | 'comment'
  | 'function'
  | 'property'
  | 'operator'
  | 'punctuation'
  | 'tag'
  | 'type'
  | 'constant';

export interface CodeToken {
  type: CodeTokenType;
  value: string;
}

export type CodeBlockTheme = 'default' | 'security' | 'vulnerable';

const COMMON_KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'def', 'delete', 'do', 'elif', 'else', 'enum', 'except', 'export', 'extends',
  'finally', 'fn', 'for', 'from', 'func', 'function', 'global', 'go', 'if', 'implements',
  'import', 'in', 'instanceof', 'interface', 'lambda', 'let', 'match', 'module', 'mut',
  'namespace', 'new', 'nonlocal', 'not', 'or', 'and', 'is', 'package', 'pass', 'private',
  'protected', 'pub', 'public', 'raise', 'readonly', 'return', 'static', 'struct', 'super',
  'switch', 'this', 'throw', 'throws', 'try', 'type', 'typeof', 'use', 'var', 'void',
  'while', 'with', 'yield', 'echo', 'fi', 'then', 'done', 'esac', 'sudo', 'exit',
  'server', 'location', 'listen', 'proxy_pass', 'return', 'include', 'worker_processes',
  'add_header', 'set_header', 'proxy_set_header', 'ssl_protocols', 'ssl_ciphers',
  'limit_req_zone', 'limit_req', 'server_tokens', 'deny', 'allow',
  'run', 'cmd', 'entrypoint', 'workdir', 'copy', 'add', 'env', 'expose', 'user',
]);

const SQL_KEYWORDS = new Set([
  'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set', 'delete',
  'create', 'table', 'alter', 'drop', 'index', 'join', 'inner', 'left', 'right', 'full',
  'on', 'as', 'and', 'or', 'not', 'null', 'is', 'in', 'like', 'between', 'order', 'by',
  'group', 'having', 'limit', 'offset', 'union', 'distinct', 'primary', 'key', 'foreign',
  'references', 'constraint', 'default', 'check', 'unique', 'grant', 'revoke', 'begin',
  'commit', 'rollback', 'prepare', 'execute', 'returning', 'with', 'exists', 'case',
  'when', 'then', 'else', 'end', 'asc', 'desc', 'count', 'sum', 'avg', 'min', 'max',
]);

const CONSTANTS = new Set([
  'true', 'false', 'null', 'undefined', 'none', 'nil', 'nan', 'infinity', 'off', 'on',
  'True', 'False', 'None', 'self', 'cls', 'process', 'window', 'document', 'console',
]);

const SECURITY_IDENTIFIERS = new Set([
  'helmet', 'rateLimit', 'expressRateLimit', 'slowDown', 'csurf', 'csrf', 'csrfToken',
  'bcrypt', 'bcryptjs', 'argon2', 'scrypt', 'pbkdf2', 'pbkdf2Sync', 'timingSafeEqual',
  'createHmac', 'createCipheriv', 'createDecipheriv', 'randomBytes', 'randomUUID',
  'DOMPurify', 'sanitize', 'sanitizeHtml', 'escapeHtml', 'escape', 'xss', 'validator',
  'zod', 'joi', 'yup', 'parse', 'safeParse', 'jwt', 'verify', 'sign', 'httpOnly',
  'sameSite', 'secure', 'maxAge', 'signed', 'cors', 'allowedOrigins', 'origin',
  'contentSecurityPolicy', 'hsts', 'frameguard', 'noSniff', 'referrerPolicy',
  'permissionsPolicy', 'crossOriginOpenerPolicy', 'crossOriginResourcePolicy',
  'disable', 'prepare', 'bind', 'parameterized', 'nonce', 'hash', 'compare',
  'checkRole', 'requireAuth', 'requireRole', 'authenticate', 'authorize', 'rbac',
  'hmac', 'sha256', 'sha512', 'aes256gcm', 'audit', 'firewall', 'waf', 'allowlist',
  'ssl_protocols', 'ssl_ciphers', 'limit_req_zone', 'limit_req', 'server_tokens',
  'add_header', 'csp', 'strictTransportSecurity', 'xFrameOptions',
  'xContentTypeOptions', 'rate_limiter', 'hmac_digest', 'compare_digest',
  'secrets', 'hashlib', 'cryptography', 'bleach', 'nh3', 'markupsafe',
]);

const BUILTIN_TYPES = new Set([
  'string', 'number', 'boolean', 'any', 'unknown', 'never', 'object', 'symbol', 'bigint',
  'void', 'Request', 'Response', 'NextFunction', 'Promise', 'Array', 'Map', 'Set', 'Record',
  'Error', 'Buffer', 'Uint8Array', 'RegExp', 'Date', 'URL', 'Headers', 'JSON', 'Math',
  'String', 'Number', 'Boolean', 'Object', 'Integer', 'Float', 'VARCHAR', 'TEXT', 'INT',
  'INTEGER', 'UUID', 'TIMESTAMP', 'BOOLEAN', 'JSONB', 'SERIAL', 'BIGINT',
]);

const VULNERABLE_MARKER_REGEX =
  /(?:\/\/|#|\/\*|<!--)\s*(?:.*?\b(?:vulnerable|insecure|unsafe|bad\s+example|do\s+not\s+use|don['’]t\s+do|sql\s+injection\s+(?:example|bug|risk)|xss\s+(?:example|bug|risk)|wrong\s+way)\b|.*(?:គ្រោះថ្នាក់|ងាយរងគ្រោះ|កុំប្រើ|ឧទាហរណ៍ខុស))/i;

const SQLI_UNSAFE_REGEX =
  /(?:`|\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^\n]*(?:\+\s*(?:req\.|params\.|query\.|body\.|user|input|id\b)|\$\{[^}]*(?:req\.|params\.|query\.|body\.|user|input|id\b)|f["']\s*SELECT))/i;

const INNER_HTML_UNSAFE_REGEX =
  /\.(?:innerHTML|outerHTML)\s*=\s*(?!['"`]\s*['"`])|dangerouslySetInnerHTML|eval\s*\(|exec\s*\(\s*[`'"].*\$\{/i;

const SECURITY_STRONG_REGEX =
  /\b(?:helmet|rateLimit|express-rate-limit|csurf|csrf|bcrypt|bcryptjs|argon2|scrypt|pbkdf2|timingSafeEqual|createHmac|createCipheriv|randomBytes|DOMPurify|sanitizeHtml|escapeHtml|safeParse|jwt\.verify|httpOnly|sameSite|contentSecurityPolicy|strict-transport-security|content-security-policy|x-frame-options|x-content-type-options|referrer-policy|permissions-policy|x-powered-by|ssl_protocols|limit_req_zone|limit_req|server_tokens|compare_digest|PreparedStatement|\.prepare\s*\(|Parameterized|requireAuth|requireRole|checkRole|RBAC|OWASP|AES-256|SHA-256|HMAC|firewall|waf|allowlist)\b|add_header\s+["']?(?:Strict-Transport|Content-Security|X-Frame|X-Content-Type|Referrer-Policy)/i;

const SECURITY_COMMENT_REGEX =
  /(?:hardened|secure\s+(?:version|example|implementation|header|config|code|fix)|fixed\s+version|defense|defensive|mitigat|protect|ការពារ|សុវត្ថិភាព|កូដការពារ|កែរួច|ដំណោះស្រាយការពារ)/i;

export function detectCodeTheme(
  code: string,
  language = '',
  isSecurityContext = false
): CodeBlockTheme {
  const sample = code.slice(0, 6000);
  if (!sample.trim()) return 'default';

  const hasVulnerableMarker = VULNERABLE_MARKER_REGEX.test(sample);
  const hasUnsafePattern =
    (SQLI_UNSAFE_REGEX.test(sample) && !/\.prepare\s*\(|\?\s*,|\$\d/.test(sample)) ||
    (INNER_HTML_UNSAFE_REGEX.test(sample) && !/DOMPurify|sanitize/i.test(sample));

  if (hasVulnerableMarker || (hasUnsafePattern && !SECURITY_STRONG_REGEX.test(sample))) {
    return 'vulnerable';
  }

  const lowerLang = language.toLowerCase();
  const isConfigSecLang = lowerLang === 'nginx' || lowerLang === 'apache' || lowerLang === 'dockerfile';

  if (
    SECURITY_STRONG_REGEX.test(sample) ||
    SECURITY_COMMENT_REGEX.test(sample) ||
    (isConfigSecLang && /add_header|ssl_|limit_req|USER\s+node|USER\s+nonroot|readOnly/i.test(sample)) ||
    (isSecurityContext && sample.trim().length > 0)
  ) {
    return 'security';
  }

  return 'default';
}

function normalizeLanguage(language: string): string {
  const raw = language.trim().toLowerCase();
  if (raw === 'js' || raw === 'jsx' || raw === 'mjs' || raw === 'cjs') return 'javascript';
  if (raw === 'ts' || raw === 'tsx' || raw === 'mts' || raw === 'cts') return 'typescript';
  if (raw === 'py') return 'python';
  if (raw === 'sh' || raw === 'zsh' || raw === 'shell') return 'bash';
  if (raw === 'yml') return 'yaml';
  if (raw === 'xml' || raw === 'svg') return 'html';
  if (raw === 'scss' || raw === 'less') return 'css';
  return raw;
}

function pushToken(tokens: CodeToken[], type: CodeTokenType, value: string): void {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === type) {
    last.value += value;
  } else {
    tokens.push({ type, value });
  }
}

function splitTokensByLine(tokens: CodeToken[]): CodeToken[][] {
  const lines: CodeToken[][] = [[]];
  for (const token of tokens) {
    if (!token.value.includes('\n')) {
      lines[lines.length - 1].push(token);
      continue;
    }
    const parts = token.value.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]) {
        lines[lines.length - 1].push({ type: token.type, value: parts[i] });
      }
      if (i < parts.length - 1) {
        lines.push([]);
      }
    }
  }
  return lines;
}

export function tokenizeCodeLines(code: string, language = ''): CodeToken[][] {
  const lang = normalizeLanguage(language);
  const tokens: CodeToken[] = [];
  const isSql = lang === 'sql';
  const isHtml = lang === 'html';
  const isHashComment =
    lang === 'python' ||
    lang === 'bash' ||
    lang === 'yaml' ||
    lang === 'toml' ||
    lang === 'ini' ||
    lang === 'env' ||
    lang === 'nginx' ||
    lang === 'apache' ||
    lang === 'dockerfile' ||
    lang === 'ruby' ||
    lang === 'rb';
  const isSlashComment =
    lang === 'javascript' ||
    lang === 'typescript' ||
    lang === 'css' ||
    lang === 'go' ||
    lang === 'rust' ||
    lang === 'rs' ||
    lang === 'java' ||
    lang === 'c' ||
    lang === 'cpp' ||
    lang === 'cs' ||
    lang === 'php' ||
    lang === 'swift' ||
    lang === 'kotlin' ||
    lang === 'kt' ||
    lang === 'json' ||
    lang === 'jsonc' ||
    lang === 'prisma' ||
    lang === 'graphql' ||
    lang === '';

  const n = code.length;
  let i = 0;

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1] ?? '';

    // Newline / whitespace
    if (ch === '\n' || ch === '\r' || ch === ' ' || ch === '\t') {
      let j = i + 1;
      while (j < n && (code[j] === ' ' || code[j] === '\t' || code[j] === '\r')) j++;
      if (ch === '\n') {
        pushToken(tokens, 'plain', '\n');
        i += 1;
      } else {
        pushToken(tokens, 'plain', code.slice(i, j));
        i = j;
      }
      continue;
    }

    // HTML comments <!-- ... -->
    if (isHtml && code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const stop = end === -1 ? n : end + 3;
      pushToken(tokens, 'comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Block comments /* ... */
    if ((isSlashComment || isSql) && ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      pushToken(tokens, 'comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Line comments // ...
    if (isSlashComment && ch === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      pushToken(tokens, 'comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    // SQL line comments -- ...
    if (isSql && ch === '-' && next === '-') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      pushToken(tokens, 'comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Hash comments # ...
    if (isHashComment && ch === '#') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      pushToken(tokens, 'comment', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Python triple-quoted strings
    if (lang === 'python' && (code.startsWith('"""', i) || code.startsWith("'''", i))) {
      const quote = code.slice(i, i + 3);
      const end = code.indexOf(quote, i + 3);
      const stop = end === -1 ? n : end + 3;
      pushToken(tokens, 'string', code.slice(i, stop));
      i = stop;
      continue;
    }

    // Strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\' && j + 1 < n) {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j += 1;
          break;
        }
        if (code[j] === '\n' && quote !== '`') {
          break;
        }
        j += 1;
      }
      const rawStr = code.slice(i, j);
      // JSON object keys vs values
      if (lang === 'json' || lang === 'jsonc') {
        let k = j;
        while (k < n && (code[k] === ' ' || code[k] === '\t')) k++;
        if (code[k] === ':') {
          pushToken(tokens, 'property', rawStr);
          i = j;
          continue;
        }
      }
      pushToken(tokens, 'string', rawStr);
      i = j;
      continue;
    }

    // HTML / JSX tags
    if (isHtml && ch === '<' && (next === '/' || /[A-Za-z!]/.test(next))) {
      let j = i + 1;
      if (code[j] === '/') j++;
      while (j < n && /[A-Za-z0-9:_-]/.test(code[j])) j++;
      pushToken(tokens, 'punctuation', code.slice(i, next === '/' ? i + 2 : i + 1));
      const tagStart = next === '/' ? i + 2 : i + 1;
      if (j > tagStart) {
        pushToken(tokens, 'tag', code.slice(tagStart, j));
      }
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxXoObB._]/.test(code[j])) j++;
      pushToken(tokens, 'number', code.slice(i, j));
      i = j;
      continue;
    }

    // Decorators / CSS @rules / env vars
    if (ch === '@' && /[A-Za-z_]/.test(next)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_-]/.test(code[j])) j++;
      pushToken(tokens, 'keyword', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers / keywords / security APIs / functions
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_$-]/.test(code[j])) {
        // Keep hyphen only in CSS/nginx/headers/env-like names
        if (
          code[j] === '-' &&
          lang !== 'css' &&
          lang !== 'nginx' &&
          lang !== 'apache' &&
          lang !== 'yaml' &&
          lang !== 'html'
        ) {
          break;
        }
        j++;
      }
      const word = code.slice(i, j);
      const lower = word.toLowerCase();

      // Look ahead for function call or object property
      let k = j;
      while (k < n && (code[k] === ' ' || code[k] === '\t')) k++;
      const nextNonSpace = code[k] ?? '';
      const prevChar = i > 0 ? code[i - 1] : '';

      if (SECURITY_IDENTIFIERS.has(word) || SECURITY_IDENTIFIERS.has(lower)) {
        pushToken(tokens, 'security', word);
      } else if (isSql && SQL_KEYWORDS.has(lower)) {
        pushToken(tokens, 'keyword', word);
      } else if (COMMON_KEYWORDS.has(word) || COMMON_KEYWORDS.has(lower)) {
        pushToken(tokens, 'keyword', word);
      } else if (CONSTANTS.has(word) || (lang === 'json' && CONSTANTS.has(lower))) {
        pushToken(tokens, 'constant', word);
      } else if (BUILTIN_TYPES.has(word)) {
        pushToken(tokens, 'type', word);
      } else if (nextNonSpace === '(') {
        pushToken(tokens, 'function', word);
      } else if (nextNonSpace === ':' && prevChar !== '?') {
        pushToken(tokens, 'property', word);
      } else if (prevChar === '.' && nextNonSpace !== '(') {
        pushToken(tokens, 'property', word);
      } else {
        pushToken(tokens, 'plain', word);
      }
      i = j;
      continue;
    }

    // Braces, brackets, parens, punctuation
    if ('{}[]();,.'.includes(ch)) {
      pushToken(tokens, 'punctuation', ch);
      i += 1;
      continue;
    }

    // Operators
    if ('=!<>+-*/%&|^~?:'.includes(ch)) {
      let j = i + 1;
      while (j < n && j - i < 3 && '=!<>+-*/%&|^~?:'.includes(code[j])) j++;
      pushToken(tokens, 'operator', code.slice(i, j));
      i = j;
      continue;
    }

    pushToken(tokens, 'plain', ch);
    i += 1;
  }

  return splitTokensByLine(tokens);
}
