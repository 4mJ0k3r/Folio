import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Profile } from '../shared/contracts.js';
import { assistProfile, getAIConfig, type AIConfig } from '../server/ai/index.js';
import { buildGroupingInput, maskExcerpt, verifyGroups } from '../server/ai/evidence.js';
import type { SourceBlock, SourceLine } from '../server/parse/types.js';

const fixture = <T>(file: string) => JSON.parse(readFileSync(new URL(`../examples/${file}`, import.meta.url), 'utf8')) as T;
const baseline = fixture<Profile>('unusual-heading.standard.json');
const expected = fixture<Profile>('unusual-heading.assisted.json');
const good = fixture('ai.expected.json');
const invalidId = fixture('ai.reject.json');
const source = fixture<{ blocks: SourceBlock[] }>('ai.request-data.json');
const config: AIConfig = { providerLabel: 'OpenAI', model: 'test-model', apiKey: 'fixture-key-only', timeoutMs: 1000 };

const makeLine = (id: string, text: string): SourceLine => ({
  id, text, page: 1, x: 1, y: 1, width: 1, height: 1, bold: false, links: [],
});
const blocks: SourceBlock[] = source.blocks.map((block) => ({
  ...block, lines: block.lines.map((line) => makeLine(line.id, line.text)),
}));
const rebuild = (_kind: string, lines: SourceLine[]): Partial<Profile> => ({
  projects: [{
    title: lines[0].text,
    description: lines[1].text,
    technologies: lines[2].text.split(',').map((s) => s.trim()),
    links: [],
  }],
});
const response = (value: unknown): Response => Response.json({
  status: 'completed', output: [{ type: 'message', role: 'assistant', content: [
    { type: 'output_text', text: JSON.stringify(value) },
  ] }],
});
const run = (value: unknown, extra: Partial<Parameters<typeof assistProfile>[0]> = {}) =>
  assistProfile({ baseline, blocks, config, rebuild, fetcher: async () => response(value), ...extra });
const isFallback = (result: Awaited<ReturnType<typeof assistProfile>>, warning: string) => {
  assert.equal(result.mode, 'fallback');
  assert.deepEqual(result.warnings, [warning]);
  assert.equal(result.profile, baseline);
};

test('provider is opt-in and only advertised on valid server configuration', () => {
  const env = { AI_PROVIDER: 'openai', AI_MODEL: 'test-model', AI_API_KEY: 'fixture-only' };
  assert.equal(getAIConfig(env), null);
  assert.equal(getAIConfig({ ...env, AI_ENABLED: 'true', AI_API_KEY: '' }), null);
  assert.equal(getAIConfig({ ...env, AI_ENABLED: 'true', AI_MODEL: '' }), null);
  assert.equal(getAIConfig({ ...env, AI_ENABLED: 'true', AI_PROVIDER: 'wrong' }), null);
  assert.equal(getAIConfig({ ...env, AI_ENABLED: 'true', AI_TIMEOUT_MS: '12000' })?.timeoutMs, 6000);
  assert.equal(getAIConfig({ ...env, AI_ENABLED: 'true', AI_TIMEOUT_MS: '1200' })?.timeoutMs, 1200);
});

test('valid fixture recovers expected facts via one server-only grouping call', async () => {
  let calls = 0;
  const output = await run(good, { fetcher: async (url, init) => {
    calls++;
    assert.equal(String(url), 'https://api.openai.com/v1/responses');
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.method, 'POST');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer fixture-key-only');
    const request = JSON.parse(String(init?.body));
    assert.equal(request.store, false);
    assert.deepEqual(request.tools, []);
    assert.equal(request.text.format.strict, true);
    assert.equal(request.text.format.schema.additionalProperties, false);
    assert.deepEqual(JSON.parse(request.input), source);
    assert.doesNotMatch(request.input, /Mira Sen|fixture-key-only|coordinates/);
    return response(good);
  } });
  assert.equal(calls, 1);
  assert.deepEqual(output, { profile: expected, mode: 'assisted', warnings: [] });
  assert.deepEqual(baseline.projects, []);
});

test('unknown, cross-block, reordered, skipped, duplicate and overlapping lines reject all suggestions', async () => {
  const multi = [...blocks, { blockId: 'B8', heading: 'Another', lines: [makeLine('L34', 'A separate line')] }];
  const suggest = (blockId: string, lineIds: string[]) => ({ blockId, kind: 'project', lineIds });
  const cases = [
    invalidId,
    { groups: [suggest('B1', ['L31'])] },
    { groups: [suggest('B7', ['L31', 'L34'])] },
    { groups: [suggest('B7', ['L33', 'L32'])] },
    { groups: [suggest('B7', ['L31', 'L33'])] },
    { groups: [suggest('B7', ['L31', 'L31'])] },
    { groups: [suggest('B7', ['L31', 'L32']), suggest('B7', ['L32', 'L33'])] },
    { groups: [suggest('B8', ['L34']), suggest('B7', ['L31'])] },
    { groups: [{ ...suggest('B7', ['L31']), title: 'Invented' }] },
  ];
  for (const proposal of cases) {
    assert.equal(verifyGroups(proposal, multi), null);
    isFallback(await run(proposal, { blocks: multi }), 'AI_REJECTED');
  }
});

test('semantic check rejects invented literals, cross-section writes and baseline overwrite', async () => {
  const original = expected.projects[0];
  for (const candidate of [
    { projects: [{ ...original, title: 'Made Up' }] },
    { projects: [{ ...original, description: 'Helped one million users.' }] },
    { projects: [{ ...original, links: [{ label: 'Demo', url: 'https://example.org/created' }] }] },
    { projects: [{ ...original, technologies: ['Script'] }] }, // substring of TypeScript is not a fact
    { projects: [original], name: 'Other Name' },
  ]) isFallback(await run(good, { rebuild: () => candidate }), 'AI_REJECTED');
  const immutable = { ...expected, projects: [{ ...original, description: 'Verified earlier' }] };
  const output = await run(good, { baseline: immutable });
  assert.equal(output.profile, immutable);
  assert.equal(output.mode, 'fallback');
});

test('a separately rejected semantic group does not block good evidence', async () => {
  const output = await run({ groups: [
    ...(good as { groups: unknown[] }).groups,
    { blockId: 'B8', kind: 'about', lineIds: ['L34'] },
  ] }, {
    blocks: [...blocks, { blockId: 'B8', heading: 'Unknown', lines: [makeLine('L34', 'Clear text.')] }],
    rebuild: (kind, lines) => kind === 'about' ? { about: 'Not in the evidence.' } : rebuild(kind, lines),
  });
  assert.deepEqual(output, { profile: expected, mode: 'assisted', warnings: ['AI_REJECTED'] });
});

test('identity and sensitive values do not cross the provider boundary', async () => {
  const selected = [
    { blockId: 'B1', heading: 'Contact details', lines: [makeLine('L1', 'Avery Owner')] },
    { blockId: 'B2', heading: 'Work', lines: [makeLine('L2', 'Password: example-only'), makeLine('L3', 'Unnecessary line')] },
    { blockId: 'B3', heading: 'Misc', lines: [makeLine('L4', 'Home Address: 123 South Street'), makeLine('L5', 'No send')] },
    { blockId: 'B4', heading: 'Portfolio excerpts', lines: [
      makeLine('L6', 'Flight map, Avery@example.org, +1 (555) 555-0100, https://example.org/hidden'),
      makeLine('L7', 'Works with React. 2018-2022.'),
      makeLine('L8', 'An apartment at 21 Meadow Lane, Wellington'),
      makeLine('L9', 'Code is ABCDE1234F and me (at) example (dot) org'),
    ] },
  ];
  const input = buildGroupingInput(selected);
  assert.notEqual(input, 'limit');
  if (input === 'limit') throw new Error('unexpected limit');
  const wire = JSON.stringify(input.wire);
  assert.deepEqual(input.wire.blocks.map((b) => b.blockId), ['B4']);
  assert.doesNotMatch(wire, /Avery|Owner|555|example|hidden|Wellington|Meadow|ABCDE1234F|Password|No send/);
  assert.match(wire, /2018-2022/);
  assert.match(wire, /\[EMAIL\].*\[NUMBER\].*\[URL\]/);
  assert.equal(maskExcerpt('Phone: 555-0100'), '[REDACTED]');
});

test('no unresolved blocks, or provider abstention, preserve standard mode', async () => {
  let called = false;
  const output = await run(good, { blocks: [], fetcher: async () => { called = true; return response(good); } });
  assert.equal(called, false);
  assert.deepEqual(output, { profile: baseline, mode: 'standard', warnings: [] });
  assert.deepEqual(await run({ groups: [] }), output);
});

test('unavailable, refusal, oversized response and malformed output degrade safely', async () => {
  isFallback(await run(good, { fetcher: async () => new Response('internal detail', { status: 429 }) }), 'AI_UNAVAILABLE');
  isFallback(await run(good, { fetcher: async () => { throw new Error('sensitive provider error'); } }), 'AI_UNAVAILABLE');
  isFallback(await run(good, { fetcher: async () => Response.json({ status: 'incomplete', output: [] }) }), 'AI_REJECTED');
  isFallback(await run(good, { fetcher: async () => new Response('bad JSON') }), 'AI_REJECTED');
  isFallback(await run(good, { fetcher: async () => new Response('a'.repeat(132_000)) }), 'AI_REJECTED');
  isFallback(await run(good, { fetcher: async () => Response.json({ status: 'completed', output: [
    { type: 'message', role: 'assistant', content: [{ type: 'refusal', refusal: 'unable' }] },
  ] }) }), 'AI_REJECTED');
});

test('timeouts abort a provider call, and an expired budget never starts one', async () => {
  let calls = 0;
  let abortSeen = false;
  const fetcher: typeof fetch = async (_, init) => {
    calls++;
    init?.signal?.addEventListener('abort', () => { abortSeen = true; }, { once: true });
    return new Promise<Response>(() => {}); // intentionally never resolves
  };
  isFallback(await run(good, { config: { ...config, timeoutMs: 15 }, fetcher }), 'AI_TIMEOUT');
  assert.equal(calls, 1);
  assert.equal(abortSeen, true);
  isFallback(await run(good, { deadline: Date.now() - 1, fetcher }), 'AI_TIMEOUT');
  assert.equal(calls, 1);
});

test('cancellation aborts an in-flight provider call; input caps avoid calling at all', async () => {
  const controller = new AbortController();
  let calls = 0;
  const fetcher: typeof fetch = async (_, init) => {
    calls++;
    assert.equal(init?.signal?.aborted, false);
    controller.abort();
    return new Promise<Response>(() => {});
  };
  isFallback(await run(good, { signal: controller.signal, fetcher }), 'AI_TIMEOUT');
  isFallback(await run(good, { fetcher, blocks: [{
    blockId: 'B1', heading: 'Unknown', lines: [makeLine('L1', 'Career details '.repeat(450))],
  }] }), 'AI_SKIPPED_LIMIT');
  assert.equal(calls, 1);
});
