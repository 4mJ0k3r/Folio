import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import { PortfolioResultSchema } from '../shared/contracts.js';

const providerEndpoint = 'https://api.openai.com/v1/responses';
const envNames = ['AI_ENABLED', 'AI_PROVIDER', 'AI_MODEL', 'AI_API_KEY', 'AI_TIMEOUT_MS'] as const;

function mockAnswer(groups: unknown[]) {
  return Response.json({ status: 'completed', output: [
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify({ groups }) }] },
  ] });
}

test('real PDF through HTTP: no-key, no-consent, admitted group and outage paths', async () => {
  const server = createApp({ serveClient: false, uploadsPerMinute: 0 }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const fetchOriginal = globalThis.fetch;
  const savedEnvironment = new Map(envNames.map((name) => [name, process.env[name]]));
  let providerMode: 'good' | 'offline' = 'good';
  let calls = 0;
  try {
    for (const name of envNames) delete process.env[name];
    const pdf = await readFile(new URL('../examples/unusual-heading.pdf', import.meta.url));
    const expected = JSON.parse(await readFile(new URL('../examples/unusual-heading.assisted.json', import.meta.url), 'utf8'));
    globalThis.fetch = async (resource, init) => {
      const destination = String(resource);
      if (destination.startsWith(base + '/')) return fetchOriginal(resource, init);
      assert.equal(destination, providerEndpoint, 'no other outbound URL is authorised');
      calls++;
      assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer synthetic-fixture-only');
      if (providerMode === 'offline') return new Response('synthetic failure', { status: 503 });
      const { input } = JSON.parse(String(init?.body));
      assert.doesNotMatch(input, /Mira Sen|synthetic-fixture-only/u);
      const wire = JSON.parse(input) as { blocks: Array<{ blockId: string; heading: string; lines: Array<{ id: string; text: string }> }> };
      const block = wire.blocks.find(({ heading }) => heading.toLowerCase() === 'things i shipped');
      assert.ok(block, 'original PDF was reconstructed into an unresolved block');
      assert.deepEqual(block.lines.map((l) => l.text), [
        'Campus Atlas', 'A keyboard-friendly map for finding rooms on campus.', 'React, TypeScript',
      ]);
      return mockAnswer([{ blockId: block.blockId, kind: 'project', lineIds: block.lines.map((line) => line.id) }]);
    };
    const capabilities = async () => (await fetch(base + '/api/capabilities')).json();
    const upload = async (optIn: boolean) => {
      const form = new FormData();
      form.append('resume', new Blob([pdf], { type: 'application/pdf' }), 'unusual-heading.pdf');
      form.append('ai', String(optIn));
      const res = await fetch(base + '/api/portfolio', { method: 'POST', body: form });
      assert.equal(res.headers.get('cache-control'), 'no-store');
      const body = await res.json();
      assert.equal(res.status, 200, JSON.stringify(body));
      return PortfolioResultSchema.parse(body);
    };
    assert.deepEqual(await capabilities(), {
      aiAvailable: false, providerLabel: null, maxBytes: 5 * 1024 * 1024, maxPages: 10,
    });
    const keyless = await upload(true);
    assert.equal(keyless.meta.mode, 'fallback');
    assert.ok(keyless.meta.warnings.includes('AI_UNAVAILABLE'));
    assert.equal(calls, 0);

    process.env.AI_ENABLED = 'true';
    process.env.AI_PROVIDER = 'openai';
    process.env.AI_MODEL = 'mock-model';
    process.env.AI_API_KEY = 'synthetic-fixture-only';
    assert.deepEqual(await capabilities(), {
      aiAvailable: true, providerLabel: 'OpenAI', maxBytes: 5 * 1024 * 1024, maxPages: 10,
    });
    const standard = await upload(false);
    assert.equal(standard.meta.mode, 'standard');
    assert.equal(calls, 0);
    assert.deepEqual(standard.profile, keyless.profile);
    const assisted = await upload(true);
    assert.equal(assisted.meta.mode, 'assisted');
    assert.deepEqual(assisted.profile, expected);
    assert.match(assisted.html, /Campus Atlas/u);
    assert.doesNotMatch(assisted.html, /synthetic-fixture-only|mock-model/u);
    assert.equal(calls, 1);
    providerMode = 'offline';
    const fallback = await upload(true);
    assert.equal(fallback.meta.mode, 'fallback');
    assert.ok(fallback.meta.warnings.includes('AI_UNAVAILABLE'));
    assert.deepEqual(fallback.profile, standard.profile);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const [name, before] of savedEnvironment) {
      if (before === undefined) delete process.env[name];
      else process.env[name] = before;
    }
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
