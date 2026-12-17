import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ProfileSchema, safeWebUrl, hasUsefulProfile } from '../shared/contracts.js';

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`../examples/${name}.expected.json`, import.meta.url), 'utf8'));
test('provided full and sparse profiles satisfy the contract', () => {
  for (const name of ['mira', 'ravi']) assert.ok(hasUsefulProfile(ProfileSchema.parse(fixture(name))));
});
test('unsafe destinations and extra contact fields are rejected', () => {
  for (const url of ['javascript:alert(1)', '//somewhere.invalid', 'https://name:pass@example.org', 'https://a.invalid\\@else.invalid', 'https://a.invalid/\n', 'https://@example.org']) assert.ok(!safeWebUrl(url), url);
  assert.ok(safeWebUrl('https://example.org/C%2B%2B'));
  const p = fixture('ravi');
  assert.equal(ProfileSchema.safeParse({ ...p, contact: { ...p.contact, address: 'Test' } }).success, false);
  assert.equal(hasUsefulProfile({ ...p, skills: [] }), false);
});
