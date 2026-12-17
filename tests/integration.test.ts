import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test, before, after } from 'node:test';
import { createApp } from '../server/app.js';
import { readPdf } from '../server/parse/pdf.js';
import { at, educationOnly, fresh, identityOnly, makePdf, markup, skillsOnly, twoPage } from './fixtures/make-pdf.mjs';

const root = new URL('../', import.meta.url);
const example = (name: string) => new URL(`examples/${name}`, root);
const MAX_BYTES = 5 * 1024 * 1024;
let base = process.env.FOLIO_TEST_URL || '';
let app: ChildProcess | undefined;
let appOutput = '';

before(async () => {
  if (base) {
    const response = await fetch(base + '/api/capabilities');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).aiAvailable, false, 'Disable the live AI provider for the external integration-test server.');
    return;
  }
  const port = await new Promise<number>((resolve, reject) => {
    const socket = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
      const address = socket.address();
      if (!address || typeof address === 'string') return reject(new Error('No test port'));
      socket.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
  base = `http://127.0.0.1:${port}`;
  app = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    cwd: root, env: {
      ...process.env, NODE_ENV: 'test', PORT: String(port), BIND: '127.0.0.1',
      AI_ENABLED: 'false', AI_API_KEY: '',
    }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  app.stdout?.on('data', (buffer: Buffer) => { appOutput += buffer.toString(); });
  app.stderr?.on('data', (buffer: Buffer) => { appOutput += buffer.toString(); });
  for (let i = 0; i < 100 && app.exitCode === null; i++) {
    try { if ((await fetch(base + '/api/capabilities')).ok) return; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  assert.fail('Test API did not start: ' + appOutput.slice(-1600));
});
after(() => { app?.kill('SIGTERM'); });

function data(bytes: Uint8Array, name = 'resume.pdf', mime = 'application/pdf') {
  const f = new FormData();
  f.append('resume', new Blob([new Uint8Array(bytes)], { type: mime }), name);
  return f;
}
const post = async (form: FormData, endpoint = base) => {
  const res = await fetch(endpoint + '/api/portfolio', { method: 'POST', body: form, signal: AbortSignal.timeout(20_000) });
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('content-type') || '', /^application\/json/);
  return { res, body: await res.json() };
};
const send = (bytes: Uint8Array, name?: string, mime?: string) => post(data(bytes, name, mime));
const accepted = (result: Awaited<ReturnType<typeof post>>) => {
  assert.equal(result.res.status, 200, JSON.stringify(result.body.error));
  assert.equal(result.body.schemaVersion, '1.0');
  assert.match(result.body.html, /^<!doctype html>/i);
  assert.match(result.body.html, /<title>/i);
  assert.match(result.body.html, /<\/html>\s*$/i);
  assert.equal(typeof result.body.meta.requestId, 'string');
  assert(Array.isArray(result.body.meta.warnings));
  return result.body;
};
const rejected = async (result: Promise<Awaited<ReturnType<typeof post>>>, status: number, code: string) => {
  const response = await result;
  assert.equal(response.res.status, status, JSON.stringify(response.body));
  assert.equal(response.body.error.code, code);
  assert.equal(response.body.error.retryable, [429, 500, 504].includes(status));
  assert.equal(typeof response.body.error.requestId, 'string');
  assert.equal(typeof response.body.error.message, 'string');
  assert.deepEqual(Object.keys(response.body), ['error']);
};
const packJson = async (name: string) => JSON.parse(await readFile(example(name), 'utf8'));

test('T01a / T09a capabilities are no-store and advertise no AI with no credential', async () => {
  const res = await fetch(base + '/api/capabilities');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), { aiAvailable: false, providerLabel: null, maxBytes: MAX_BYTES, maxPages: 10 });
});

test('T01a Mira PDF produces the exact expected 8-group profile and complete static HTML', async () => {
  const form = data(await readFile(example('mira.pdf')), 'diverse-source-name.pdf');
  form.append('ai', 'false');
  const out = accepted(await post(form));
  assert.deepEqual(out.profile, await packJson('mira.expected.json'));
  assert.equal(out.meta.mode, 'standard');
  assert.match(out.html, /Campus Atlas/);
  assert.match(out.html, /https:\/\/notes\.example\.org/);
  assert.match(out.html, /<meta[^>]+content-security-policy/i);
  assert.doesNotMatch(out.html, /<script(?:\s|>)/i);
});

test('T02a consecutive Ravi PDF never contains stale Mira data or empty sections', async () => {
  const out = accepted(await send(await readFile(example('ravi.pdf'))));
  assert.deepEqual(out.profile, await packJson('ravi.expected.json'));
  assert.match(out.html, /Ravi Das/);
  assert.doesNotMatch(out.html, /Campus Atlas|<footer\b|href="#contact"/i);
});

test('T01c / T02b / T03c new Nora source owns its project and annotation without a contact footer', async () => {
  const out = accepted(await send(fresh(), 'mira.pdf'));
  assert.equal(out.profile.name, 'Nora Vale');
  assert.deepEqual(out.profile.skills, ['Svelte', 'CSS', 'SQLite']);
  assert.deepEqual(out.profile.projects.map((p: { title: string }) => p.title), ['Night Signal']);
  assert.deepEqual(out.profile.projects[0].links, [{ label: 'Demo', url: 'https://night-signal.example.org' }]);
  assert.deepEqual(out.profile.contact.links, []);
  assert.doesNotMatch(out.html, /Mira Sen|Campus Atlas|<footer\b|href="#contact"/i);
});

test('T02c education-only PDF renders with a neutral title and no derived name', async () => {
  const out = accepted(await send(educationOnly()));
  assert.equal(out.profile.name, null);
  assert.equal(out.profile.education[0].qualification, 'B.Tech in Computer Science');
  assert.match(out.html, /<h1[^>]*>\s*Portfolio\s*<\/h1>/i);
});

test('T03b repeated header and wrapped page-continuation bullets retain their parent', async () => {
  const { profile } = accepted(await send(twoPage()));
  assert.equal(profile.name, 'Nora Vale');
  assert.deepEqual(profile.experience, [{
    role: 'Design intern', organization: 'Aster Studio', period: 'Jan 2026 - Jun 2026',
    highlights: [
      'Built an accessible component library for the studio dashboard.',
      'Documented the library for new contributors.',
    ],
  }]);
});

test('T04a missing, empty, duplicate, unknown and invalid multipart parts are safe errors', async () => {
  await rejected(post(new FormData()), 400, 'INVALID_REQUEST');
  await rejected(send(Buffer.alloc(0)), 400, 'INVALID_REQUEST');
  let form = data(fresh());
  form.append('resume', new Blob([new Uint8Array(fresh())], { type: 'application/pdf' }), 'also.pdf');
  await rejected(post(form), 400, 'INVALID_REQUEST');
  form = data(fresh()); form.append('ai', 'false'); form.append('ai', 'true');
  await rejected(post(form), 400, 'INVALID_REQUEST');
  form = data(fresh()); form.append('extra', 'not allowed');
  await rejected(post(form), 400, 'INVALID_REQUEST');
  form = data(fresh()); form.append('ai', 'maybe');
  await rejected(post(form), 400, 'INVALID_REQUEST');
});

test('T04b spoofed PDF content and wrong MIME fail before PDF processing; generic MIME works for real PDF', async () => {
  await rejected(send(Buffer.from('plain text')), 415, 'NOT_PDF');
  await rejected(send(fresh(), 'document.pdf', 'text/plain'), 415, 'NOT_PDF');
  assert.equal(accepted(await send(fresh(), 'document.pdf', 'application/octet-stream')).profile.name, 'Nora Vale');
});

test('T04c locked and corrupt PDFs get distinct errors, and a valid recovery works', async () => {
  await rejected(send(await readFile(new URL('tests/fixtures/locked.pdf', root))), 422, 'PDF_LOCKED');
  await rejected(send(Buffer.from('%PDF-1.7\nmalformed\n%%EOF\n')), 422, 'PDF_CORRUPT');
  assert.equal(accepted(await send(fresh())).profile.name, 'Nora Vale');
});

test('T04d / T04e blank and non-text pages do not invent content', async () => {
  await rejected(send(makePdf([{}])), 422, 'NO_TEXT');
  await rejected(send(makePdf([{ illustration: true }])), 422, 'NO_TEXT');
  const out = accepted(await send(skillsOnly(2)));
  assert(out.meta.warnings.includes('PARTIAL_TEXT'), JSON.stringify(out.meta));
  assert.deepEqual(out.profile.skills, ['Svelte', 'CSS', 'SQLite']);
});

test('T04f the contact-only PDF is rejected as NO_PROFILE', async () => {
  await rejected(send(identityOnly()), 422, 'NO_PROFILE');
});

function padPdf(pdf: Buffer, total: number) {
  // Add an ignorable PDF comment after the magic line without invalidating xref.
  // Fixed-width offset replacement below keeps each entry's width constant.
  const eol = pdf.indexOf(0x0a) + 1;
  const original = pdf.toString('latin1');
  const padding = total - pdf.length;
  const xrefAt = original.lastIndexOf('\nxref\n') + 1;
  const xrefPart = original.slice(xrefAt).replace(/^(\d{10}) 00000 n/gm, (_, num: string) =>
    `${String(Number(num) + padding).padStart(10, '0')} 00000 n`);
  const suffix = xrefPart.replace(/(startxref\n)(\d+)/, (_, prefix: string, n: string) => {
    const value = String(Number(n) + padding);
    // Keep file length exact by padding the original numeric token before this rewrite.
    return prefix + value;
  });
  const adjustment = suffix.length - xrefPart.length;
  const effective = padding - adjustment;
  const exact = original.slice(xrefAt)
    .replace(/^(\d{10}) 00000 n/gm, (_, num: string) =>
      `${String(Number(num) + effective).padStart(10, '0')} 00000 n`)
    .replace(/(startxref\n)(\d+)/, (_, prefix: string, n: string) => prefix + String(Number(n) + effective));
  return Buffer.from(original.slice(0, eol) + '%' + 'A'.repeat(effective - 2) + '\n' + original.slice(eol, xrefAt) + exact, 'latin1');
}

test('T05a byte boundary: 5 MiB accepted; one extra byte rejected', async () => {
  const exact = padPdf(fresh(), MAX_BYTES);
  assert.equal(exact.length, MAX_BYTES);
  assert.equal(accepted(await send(exact)).profile.name, 'Nora Vale');
  const over = padPdf(fresh(), MAX_BYTES + 1);
  assert.equal(over.length, MAX_BYTES + 1);
  await rejected(send(over), 413, 'FILE_TOO_LARGE');
});

test('T05b page boundary: 10 pages accepted; 11 rejected', async () => {
  assert.equal(accepted(await send(skillsOnly(10))).profile.name, 'Nora Vale');
  await rejected(send(skillsOnly(11)), 413, 'DOCUMENT_LIMIT');
});

function makeAtCharLimit(count: number) {
  const first = [at('Nora Vale', 50, 745, 'name'), at('Skills', 50, 692, 'bold'), at('Svelte, CSS, SQLite', 50, 670)];
  let left = count - first.reduce((sum, line) => sum + line.text.length, 0);
  const other = Array.from({ length: 9 }, () => ({
    lines: Array.from({ length: 52 }, (_, row) => {
      const chunk = Math.min(130, left);
      left -= chunk;
      return { ...at('a'.repeat(chunk), 20, 775 - row * 14), size: 4 };
    }).filter(line => line.text),
  }));
  assert.equal(left, 0);
  return makePdf([{ lines: first }, ...other]);
}

test('T05b extracted-text boundary: 60,000 accepted; one extra character rejected', async () => {
  assert.equal(accepted(await send(makeAtCharLimit(60_000))).profile.name, 'Nora Vale');
  await rejected(send(makeAtCharLimit(60_001)), 413, 'DOCUMENT_LIMIT');
});

async function local(options: Parameters<typeof createApp>[0], run: (url: string) => Promise<void>) {
  const server = createApp({ ...options, serveClient: false }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => server.once('listening', resolve).once('error', reject));
  const address = server.address();
  assert(address && typeof address !== 'string');
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('T07d configured upload limit returns a safe 429 with Retry-After', async () => {
  await local({ uploadsPerMinute: 1 }, async url => {
    accepted(await post(data(fresh()), url));
    const r = await post(data(fresh()), url);
    await rejected(Promise.resolve(r), 429, 'BUSY');
    assert(Number.parseInt(r.res.headers.get('Retry-After') || '', 10) >= 1);
  });
});

test('T10a deadline aborts a stalled read and the next real upload succeeds', async () => {
  let calls = 0;
  let aborted = false;
  await local({ uploadsPerMinute: 0, maxConcurrent: 1, processingBudgetMs: 1100,
    readPdf(bytes, deadline, signal) {
      if (calls++ > 0) return readPdf(bytes, deadline, signal);
      return new Promise((_resolve, reject) => signal.addEventListener('abort', () => {
        aborted = true;
        reject(signal.reason);
      }, { once: true }));
    },
  }, async url => {
    await rejected(post(data(fresh()), url), 504, 'PROCESSING_TIMEOUT');
    assert(aborted);
    assert.equal(accepted(await post(data(fresh()), url)).profile.name, 'Nora Vale');
  });
});

test('T09a AI requested while unavailable never blocks a viable baseline', async () => {
  const f = data(await readFile(example('unusual-heading.pdf')));
  f.append('ai', 'true');
  const out = accepted(await post(f));
  assert.equal(out.profile.name, 'Mira Sen');
  assert.deepEqual(out.profile.skills, ['React', 'TypeScript']);
  assert.equal(out.meta.mode, 'fallback');
  assert(out.meta.warnings.includes('AI_UNAVAILABLE'), JSON.stringify(out.meta));
});

test('T10b / T10c HTML treats literal markup as text and omits unsupported URL schemes', async () => {
  const out = accepted(await send(markup()));
  assert.match(out.html, /&lt;mark&gt;sample&lt;\/mark&gt;/);
  assert.doesNotMatch(out.html, /<mark>|ftp:\/\//);
  assert.doesNotMatch(appOutput, /Nora Vale|nora@example\.org|Night Signal/);
});

test('Folio studio renders five validated, safe documents and applies layout/privacy options', async () => {
  const { PORTFOLIO_TEMPLATES, defaultPortfolioOptions } = await import('../shared/contracts.js');
  const source = await fetch(base+'/api/portfolio',{method:'POST',body:data(await readFile(example('mira.pdf')))});
  assert.equal(source.status,200);
  const {profile}=await source.json();
  const render = (body:unknown, origin?:string) => fetch(base+'/api/render',{
    method:'POST',headers:{'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:JSON.stringify(body),
  });
  const options={...defaultPortfolioOptions, accent:'#a23e85',hideEmail:true,hidePhone:true,hideLinks:true,
    order:['skills',...defaultPortfolioOptions.order.filter(s=>s!=='skills')],hidden:['education']};
  const structures=new Set();
  for(const template of PORTFOLIO_TEMPLATES){
    const response=await render({profile,options:{...options,template}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.match(response.headers.get('content-type')||'',/^text\/plain/);
    const html=await response.text();
    assert.ok(html.startsWith('<!doctype html>'));
    assert.match(html,new RegExp('data-template="'+template+'"'));
    assert.match(html,/--accent:#a23e85/);
    assert.doesNotMatch(html,/<script\b|mailto:|tel:|id="education"/i);
    assert.ok(html.indexOf('id="skills"') < html.indexOf('id="projects"'));
    structures.add(html.slice(html.indexOf('<main'),html.indexOf('</main>')).replace(/class="[^"]+"/g,''));
  }
  assert.equal(structures.size,5);
  assert.equal((await render({profile,options:{...options,accent:'red; } </style>'}})).status,400);
  assert.equal((await render({profile,options:{...options,order:['skills','skills']}})).status,400);
  assert.equal((await render({profile,options},'https://unrelated.example')).status,400);
  assert.equal((await render({profile:{...profile,contact:{...profile.contact,links:[{label:'Unsafe',url:'javascript:bad()'}]}},options})).status,400);
});
