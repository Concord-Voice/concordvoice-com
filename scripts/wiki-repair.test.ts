import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attemptDates, repairDecision, revisionKey } from './wiki-repair.mjs';

const sha = (character: string) => character.repeat(40);
const heads = { 'self-hosted': sha('a'), desktop: sha('b'), mobile: sha('c') };

function manifest(overrides: Partial<Record<keyof typeof heads, string>> = {}) {
  const revisions = { ...heads, ...overrides };
  return {
    schemaVersion: 1,
    wikis: {
      'self-hosted': { repository: 'Concord-Voice/Self-Hosted', commit: revisions['self-hosted'] },
      desktop: { repository: 'Concord-Voice/Desktop', commit: revisions.desktop },
      mobile: { repository: 'Concord-Voice/Mobile', commit: revisions.mobile },
    },
  };
}

test('revisionKey returns null only when the complete deployed vector matches every current wiki head', () => {
  assert.equal(revisionKey(manifest(), heads), null);
  const key = revisionKey(manifest({ desktop: sha('d') }), heads);
  assert.match(key!, /^[0-9a-f]{32}$/);
  assert.equal(key, revisionKey(manifest({ desktop: sha('d') }), heads));
  assert.notEqual(key, revisionKey(manifest({ mobile: sha('d') }), heads));
});

test('revisionKey rejects incomplete, malformed, and wrong-source manifests before deciding to request a build', () => {
  assert.throws(() => revisionKey({ schemaVersion: 2, wikis: {} }, heads), /schema|manifest/i);
  assert.throws(() => revisionKey({ schemaVersion: 1, wikis: { desktop: {} } }, heads), /manifest|source|repository/i);
  assert.throws(() => revisionKey(manifest({ desktop: 'not-a-sha' }), heads), /revision|invalid|source|repository|manifest/i);
  assert.throws(() => revisionKey(manifest(), { ...heads, desktop: 'not-a-sha' }), /revision|invalid|head|sha|source/i);
  const wrongRepository = manifest();
  wrongRepository.wikis.mobile.repository = 'Concord-Voice/Desktop';
  assert.throws(() => revisionKey(wrongRepository, heads), /repository|source|manifest/i);
});

test('repairDecision requests first divergence, waits during cooldown, fails after retry exhaustion, and lets manual recovery through', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  assert.equal(repairDecision([], now), 'request');
  assert.equal(repairDecision(['2026-12-26T11:31:00.000Z'], now), 'wait');
  assert.equal(repairDecision(['2026-12-26T11:30:00.000Z'], now), 'request');
  assert.equal(repairDecision(['2026-12-26T11:31:00.000Z', '2026-12-26T11:45:00.000Z'], now), 'wait');
  assert.equal(repairDecision(['2026-12-26T11:29:00.000Z', '2026-12-26T11:30:00.000Z'], now), 'failed');
  assert.equal(repairDecision(['2026-12-26T11:59:59.999Z'], now, true), 'request');
});

test('repair counts matching nonexpired main receipts across all artifact pages', () => {
  const receipt = {
    name: 'wiki-repair-example', created_at: '2026-01-01T00:00:00Z', expired: false,
    workflow_run: { head_branch: 'main', head_repository_id: 42 },
  };
  const pages = [
    { artifacts: [
      { ...receipt, expired: true }, { ...receipt, name: 'other' },
      { ...receipt, workflow_run: { head_branch: 'preview', head_repository_id: 42 } },
      { ...receipt, workflow_run: { head_branch: 'main', head_repository_id: 67 } },
    ] },
    { artifacts: [receipt] },
  ];
  assert.deepEqual(attemptDates(pages, receipt.name, '42'), [receipt.created_at]);
  assert.throws(() => attemptDates([], receipt.name, '42'), /artifact response/);
  assert.throws(() => attemptDates([{}], receipt.name, '42'), /artifact response/);
  assert.throws(() => attemptDates(pages, receipt.name, ''), /repository ID/);
});
