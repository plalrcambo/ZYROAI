import test from 'node:test';
import assert from 'node:assert/strict';
import { detectCodeTheme, tokenizeCodeLines } from './codeHighlight.ts';

function joinLines(lines: ReturnType<typeof tokenizeCodeLines>): string {
  return lines.map((line) => line.map((t) => t.value).join('')).join('\n');
}

test('tokenizeCodeLines preserves exact code characters across languages', () => {
  const js = `{\n  "Hello World!"\n}\nconst x = 42; // greeting`;
  const lines = tokenizeCodeLines(js, 'javascript');
  assert.equal(lines.length, 4);
  assert.equal(joinLines(lines), js);

  const flat = lines.flat();
  assert.ok(flat.some((t) => t.type === 'punctuation' && t.value === '{'));
  assert.ok(flat.some((t) => t.type === 'string' && t.value === '"Hello World!"'));
  assert.ok(flat.some((t) => t.type === 'keyword' && t.value === 'const'));
  assert.ok(flat.some((t) => t.type === 'number' && t.value === '42'));
  assert.ok(flat.some((t) => t.type === 'comment' && t.value === '// greeting'));
});

test('tokenizeCodeLines handles multiline comments and Python triple strings cleanly', () => {
  const py = `"""Line 1\nLine 2"""\ndef check_auth(token):\n    return True # ok`;
  const lines = tokenizeCodeLines(py, 'python');
  assert.equal(lines.length, 4);
  assert.equal(joinLines(lines), py);
  assert.equal(lines[0][0].type, 'string');
  assert.equal(lines[1][0].type, 'string');
  assert.ok(lines[2].some((t) => t.type === 'keyword' && t.value === 'def'));
  assert.ok(lines[3].some((t) => t.type === 'constant' && t.value === 'True'));
  assert.ok(lines[3].some((t) => t.type === 'comment'));
});

test('tokenizeCodeLines highlights SQL keywords and JSON object keys', () => {
  const sql = `SELECT id, email FROM users WHERE id = $1; -- safe`;
  const sqlLines = tokenizeCodeLines(sql, 'sql');
  assert.equal(joinLines(sqlLines), sql);
  assert.ok(sqlLines[0].some((t) => t.type === 'keyword' && t.value === 'SELECT'));
  assert.ok(sqlLines[0].some((t) => t.type === 'comment'));

  const json = `{\n  "status": "ok",\n  "port": 3000\n}`;
  const jsonLines = tokenizeCodeLines(json, 'json');
  assert.equal(joinLines(jsonLines), json);
  assert.ok(jsonLines[1].some((t) => t.type === 'property' && t.value === '"status"'));
  assert.ok(jsonLines[1].some((t) => t.type === 'string' && t.value === '"ok"'));
  assert.ok(jsonLines[2].some((t) => t.type === 'number' && t.value === '3000'));
});

test('detectCodeTheme identifies default, hardened security, and vulnerable snippets', () => {
  assert.equal(detectCodeTheme(`console.log("Hello World!");`, 'javascript'), 'default');

  const hardened = `import helmet from 'helmet';\nimport rateLimit from 'express-rate-limit';\napp.use(helmet());\nconst stmt = db.prepare('SELECT * FROM users WHERE id = ?');`;
  assert.equal(detectCodeTheme(hardened, 'javascript'), 'security');
  const secTokens = tokenizeCodeLines(hardened, 'javascript').flat();
  assert.ok(secTokens.some((t) => t.type === 'security' && t.value === 'helmet'));
  assert.ok(secTokens.some((t) => t.type === 'security' && t.value === 'rateLimit'));
  assert.ok(secTokens.some((t) => t.type === 'security' && t.value === 'prepare'));

  const vuln = `// VULNERABLE: SQL Injection example\nconst q = "SELECT * FROM users WHERE id = " + req.query.id;`;
  assert.equal(detectCodeTheme(vuln, 'javascript'), 'vulnerable');

  assert.equal(detectCodeTheme(`const a = 1;`, 'javascript', true), 'security');
});
