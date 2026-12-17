// Run the provided developer pack's scorer without training on its holdout cases.
// This program defaults to standard + keyless fallback. No real provider is used
// unless the caller deliberately enables the adapter AND sets FOLIO_BENCH_LIVE=1.
import assert from 'node:assert/strict';
import { readdir, readFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { performance } from 'node:perf_hooks';

const [pack, url = 'http://localhost:3000', dest] = process.argv.slice(2);
if (!pack) {
  throw new Error('Usage: node tests/integration-benchmark.mjs PATH-TO-DEVELOPER-PACK [BASE-URL] [OUTPUT-DIRECTORY]');
}
const root = resolve(pack);
const bench = join(root, 'qa', 'benchmark');
const scorer = join(root, 'qa', 'score.mjs');
const files = (await readdir(bench)).filter(name => name.endsWith('.pdf')).sort();
assert.equal(files.length, 10, 'Expected ten held-out PDFs');
const output = dest ? resolve(dest) : await mkdtemp(join(tmpdir(), 'folio-holdout-'));
const standard = join(output, 'standard');
const requestedAi = join(output, 'requested-ai');
await mkdir(standard, { recursive: true });
await mkdir(requestedAi, { recursive: true });
const capResponse = await fetch(url + '/api/capabilities');
assert.equal(capResponse.status, 200);
const capabilities = await capResponse.json();
if (capabilities.aiAvailable && process.env.FOLIO_BENCH_LIVE !== '1') {
  throw new Error('Real provider configured. Disable it for fallback testing, or explicitly opt in to live synthetic benchmark with FOLIO_BENCH_LIVE=1.');
}

const submit = async (bytes, file, ai = false) => {
  const form = new FormData();
  form.set('resume', new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), file);
  form.set('ai', String(ai));
  const start = performance.now();
  const res = await fetch(url + '/api/portfolio', {
    method: 'POST', body: form, signal: AbortSignal.timeout(20_000),
  });
  const result = await res.json();
  return { result, status: res.status, elapsedMs: Math.round(performance.now() - start) };
};
const runs = [];
for (const file of files) {
  const bytes = await readFile(join(bench, file));
  const caseName = file.replace(/\.pdf$/, '');
  for (const [ai, path] of [[false, standard], [true, requestedAi]]) {
    const { result, status, elapsedMs } = await submit(bytes, file, ai);
    await writeFile(join(path, caseName + '.json'), JSON.stringify(result.profile ?? result, null, 2));
    runs.push({ case: caseName, aiRequested: ai, status, mode: result.meta?.mode, warnings: result.meta?.warnings, error: result.error?.code, elapsedMs });
  }
}
const checks = execFileSync(process.execPath, [scorer, '--self-test'], { encoding: 'utf8', cwd: root }).trim();
const scores = JSON.parse(execFileSync(process.execPath,[scorer, standard, requestedAi],{ encoding: 'utf8', cwd: root }));
// Warm measurements are end-to-end HTTP client times, a conservative upper bound
// on service processing from the last upload byte in this loopback environment.
const development = await Promise.all(['mira.pdf', 'ravi.pdf'].map(async name =>
  [name, await readFile(join(root, 'examples', name))]));
for (const [name, bytes] of development) {
  assert.equal((await submit(bytes, name)).status, 200, 'Warm-up failed');
}
const warm = [];
for (let i = 0; i < 20; i++) {
  const [name, bytes] = development[i % development.length];
  const result = await submit(bytes, name);
  assert.equal(result.status, 200, 'Warm measurement failed');
  warm.push(result.elapsedMs);
}
const sorted = warm.toSorted((a, b) => a - b);
const latency = {
  samples: warm, min: sorted[0], median: (sorted[9] + sorted[10]) / 2,
  p95: sorted[Math.ceil(sorted.length * .95) - 1], max: sorted.at(-1),
  definition: 'HTTP round trip on loopback; upload and full response included',
};
const info = {
  node: process.version, checks,
  providerConfigured: capabilities.aiAvailable, providerLabel: capabilities.providerLabel,
  secondRunMeaning: capabilities.aiAvailable ? 'live provider requested; see modes' : 'unconfigured fallback; not an assisted quality benchmark',
  runs, latency, scores,
};
await writeFile(join(output, 'report.json'), JSON.stringify(info, null, 2));
console.log(JSON.stringify({output, ...info}, null, 2));
