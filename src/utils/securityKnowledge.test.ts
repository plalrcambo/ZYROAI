import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSecurityApisContext,
  parsePublicApisSecurityMarkdown,
  selectRelevantSecurityApis,
} from './securityKnowledge';

const SAMPLE_README = `
### Security
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [HaveIBeenPwned](https://haveibeenpwned.com/API/v3) | Passwords which have previously been exposed in data breaches | \`apiKey\` | Yes | Unknown |
| [Mozilla Observatory](https://observatory.mozilla.org/) | HTTP security headers and TLS configuration grading | No | Yes | Yes |
| [Insecure Example](http://bad.example.com) | Should be skipped | No | No | No |

### Anti-Malware
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [URLhaus](https://urlhaus-api.abuse.ch/) | Share and look up malware distribution URLs | No | Yes | Yes |

### Authentication & Authorization
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [Stytch](https://stytch.com/docs) | Passwordless and MFA authentication APIs | \`apiKey\` | Yes | Yes |

### Data Validation
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [Email Validator](https://validator.example.org/docs) | Validate email input formats | No | Yes | Yes |
`;

test('parsePublicApisSecurityMarkdown parses all 4 defensive sections and skips insecure HTTP entries', () => {
  const parsed = parsePublicApisSecurityMarkdown(SAMPLE_README);
  assert.equal(parsed.length, 5);
  assert.equal(parsed.some((e) => e.name === 'Insecure Example'), false);
  assert.equal(parsed.some((e) => e.category === 'Anti-Malware' && e.name === 'URLhaus'), true);
  assert.equal(parsed.some((e) => e.category === 'Authentication & Authorization'), true);
  assert.equal(parsed.some((e) => e.category === 'Data Validation'), true);
});

test('selectRelevantSecurityApis ranks matching defensive tools first and formats context cleanly', () => {
  const parsed = parsePublicApisSecurityMarkdown(SAMPLE_README);
  const picks = selectRelevantSecurityApis(parsed, 'Check my login password breach and HTTP headers', 3);
  assert.equal(picks.length, 3);
  const names = picks.map((p) => p.name);
  assert.ok(names.includes('HaveIBeenPwned') || names.includes('Mozilla Observatory'));

  const ctx = formatSecurityApisContext(picks);
  assert.ok(ctx.includes('https://github.com/public-apis/public-apis'));
  assert.ok(ctx.includes('[PublicAPI 1]'));
});
