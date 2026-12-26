import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { test, type TestContext } from 'node:test';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { buildSnapshot } from './wiki-portal.mjs';
import { readGitTree } from './wiki-source.mjs';

type WikiFixture = {
  id: 'self-hosted' | 'desktop' | 'mobile';
  name: 'Self-Hosted' | 'Desktop' | 'Mobile';
  commit: string;
  files: Map<string, Buffer>;
};

const revision = (character: string) => character.repeat(40);

function wiki(
  id: WikiFixture['id'],
  name: WikiFixture['name'],
  commit: string,
  files: Record<string, string>,
): WikiFixture {
  return {
    id,
    name,
    commit,
    files: new Map(Object.entries(files).map(([file, content]) => [file, Buffer.from(content)])),
  };
}

function fixture(): WikiFixture[] {
  return [
    wiki('self-hosted', 'Self-Hosted', revision('a'), {
      'Home.md': '# Run your own service\n\n[Plan](https://github.com/Concord-Voice/Self-Hosted/wiki/Planning-Your-Server)',
      'Planning-Your-Server.md': '# Planning your server\n\n## Before you begin\n\nUse a host you control.',
      '_Sidebar.md': '[Home](https://github.com/Concord-Voice/Self-Hosted/wiki/Home)\n\n* [Plan](https://github.com/Concord-Voice/Self-Hosted/wiki/Planning-Your-Server)',
    }),
    wiki('desktop', 'Desktop', revision('b'), {
      'Home.md': '# Desktop\n\n[Connect](https://github.com/Concord-Voice/Desktop/wiki/Connecting-to-a-Self-Hosted-Server#choose-a-server)',
      'Connecting-to-a-Self-Hosted-Server.md': '# Connect to a server\n\n[Plan](https://github.com/Concord-Voice/Self-Hosted/wiki/Planning-Your-Server#before-you-begin)',
      'Settings-‐-About-&-Updates.md': '# About and updates\n\nCheck the version.',
      'NOTICE.md': '# Notices\n\nThis page is intentionally outside the sidebar.',
      '_Sidebar.md': '[Home](https://github.com/Concord-Voice/Desktop/wiki/Home)\n\n* [Connect](https://github.com/Concord-Voice/Desktop/wiki/Connecting-to-a-Self-Hosted-Server)\n* [Settings](https://github.com/Concord-Voice/Desktop/wiki/Settings-%E2%80%90-About-%26-Updates)',
    }),
    wiki('mobile', 'Mobile', revision('c'), {
      'Home.md': '# Mobile\n\n[Desktop](https://github.com/Concord-Voice/Desktop/wiki/Home)',
      'Sign-in-and-saved-sessions.md': '# Sign in\n\nUse your saved session.',
    }),
  ];
}

async function snapshot(t: TestContext, wikis = fixture()) {
  const output = mkdtempSync(path.join(tmpdir(), 'wiki-portal-test-'));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  return { output, result: await buildSnapshot(wikis, output) };
}

function json<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

test('buildSnapshot derives routes, manifest, and search from one complete fixture', async (t) => {
  const { output, result } = await snapshot(t);
  const data = json<any>(path.join(output, 'snapshot.json'));
  const manifest = json<any>(path.join(output, 'public', 'docs', 'manifest.json'));

  assert.deepEqual(data.products.map((product: any) => product.id), ['self-hosted', 'desktop', 'mobile']);
  const desktop = data.products.find((product: any) => product.id === 'desktop');
  assert.equal(desktop.pages.length, 4);
  assert.equal(desktop.pages.some((page: any) => page.title === 'NOTICE'), true);
  assert.equal(desktop.pages.find((page: any) => page.slug === '').url, '/docs/desktop/');
  assert.equal(desktop.pages.find((page: any) => page.title === 'Settings — About & Updates').url, '/docs/desktop/settings-about-updates/');
  assert.deepEqual(manifest.wikis, {
    desktop: { repository: 'Concord-Voice/Desktop', commit: revision('b'), pageCount: 4 },
    mobile: { repository: 'Concord-Voice/Mobile', commit: revision('c'), pageCount: 2 },
    'self-hosted': { repository: 'Concord-Voice/Self-Hosted', commit: revision('a'), pageCount: 2 },
  });
  assert.equal(manifest.schemaVersion, 1);
  assert.match(manifest.generatedAt, /^\d{4}-\d{2}-\d{2}T/);
  const search = json<any[]>(path.join(output, 'public', data.searchUrl.replace(/^\//, '')));
  assert.equal(search.some((entry) => entry.title === 'NOTICE' && entry.product === 'Desktop'), true);
  assert.equal(search.some((entry) => entry.text.includes('Before you begin')), true);
  assert.equal(result.products.length, 3);
});

test('buildSnapshot sanitizes content and rewrites recognized wiki links locally', async (t) => {
  const wikis = fixture();
  const desktop = wikis.find((item) => item.id === 'desktop')!;
  desktop.files.set('Unsafe.md', Buffer.from('# Unsafe\n\n<script>alert(1)</script><img src="javascript:alert(2)" onerror="alert(3)">\n\n[unsafe](javascript:alert(4))\n\n[external](https://example.test/help)'));
  const { output } = await snapshot(t, wikis);
  const data = json<any>(path.join(output, 'snapshot.json'));
  const pages = data.products.find((product: any) => product.id === 'desktop').pages;
  const connect = pages.find((page: any) => page.title === 'Connecting to a Self Hosted Server');
  const unsafe = pages.find((page: any) => page.title === 'Unsafe');

  assert.match(connect.html, /href="\/docs\/self-hosted\/planning-your-server\/#wiki-before-you-begin"/);
  assert.doesNotMatch(unsafe.html, /<script|onerror=|javascript:/i);
  assert.match(unsafe.html, /href="https:\/\/example\.test\/help"/);
  assert.match(data.products.find((product: any) => product.id === 'desktop').sidebarHtml, /\/docs\/desktop\/settings-about-updates\//);
});

test('explicit anchors and repeated footnotes keep unique local destinations across wiki links', async (t) => {
  const wikis = fixture();
  wikis[0].files.set('Home.md', Buffer.from('[Setup](https://github.com/Concord-Voice/Desktop/wiki/Home#setup)'));
  wikis[1].files.set('Home.md', Buffer.from([
    '# Setup',
    '<a id="setup"></a>',
    '<a name="Old-Setup"></a>',
    '[Jump](#setup) [Legacy](#Old-Setup)',
    'See note[^1] and again[^1].',
    '[^1]: This is a footnote.',
  ].join('\n\n')));
  wikis[1].files.set('_Sidebar.md', Buffer.from('<a id="setup"></a>\n\n[Setup](#setup)'));

  const { result } = await snapshot(t, wikis);
  const [hosted, desktop] = result.products;
  const { html } = desktop.pages.find((page: { slug: string }) => !page.slug);
  const targets = Array.from(html.matchAll(/ id="([^"]+)"/g), (match: RegExpMatchArray) => match[1]);
  assert.equal(new Set(targets).size, targets.length);
  assert.ok(targets.every((id) => id.startsWith('wiki-')));
  assert.match(html, /<a id="wiki-setup"><\/a>/);
  assert.match(html, /<a id="wiki-Old-Setup"><\/a>/);
  assert.match(html, /<h2 id="wiki-setup-1">Setup<\/h2>/);
  assert.doesNotMatch(html, / name="/);
  assert.doesNotMatch(desktop.sidebarHtml, / id="/);
  const referringPages = [html, desktop.sidebarHtml, hosted.pages.find((page: { slug: string }) => !page.slug).html];
  for (const content of referringPages) {
    assert.ok(content.includes('href="/docs/desktop/#wiki-setup"'));
    for (const [, fragment] of content.matchAll(/href="\/docs\/desktop\/#([^"]+)"/g)) {
      assert.ok(targets.includes(fragment), 'Missing target ' + fragment);
    }
  }
  assert.equal(html.match(/href="[^"]*#wiki-user-content-fn-1"/g)?.length, 2);
  assert.equal(html.match(/href="[^"]*#wiki-user-content-fnref-1[^"]*"/g)?.length, 2);
});

test('code blocks are labeled keyboard regions while inline code remains in the reading flow', async (t) => {
  const wikis = fixture();
  wikis[2].files.set('Home.md', Buffer.from('Use `help`.\n\n```sh\n' + 'command '.repeat(32) + '\n```'));
  const { result } = await snapshot(t, wikis);
  const { html } = result.products[2].pages.find((page: { slug: string }) => !page.slug);
  const pre = html.match(/<pre[^>]*>/)?.[0] ?? '';
  assert.match(pre, /tabindex="0"/);
  assert.match(pre, /role="region"/);
  assert.match(pre, /aria-label="Code block"/);
  assert.match(html, /<code>help<\/code>/);
  assert.match(html, /<code class="language-sh">/);
});

test('buildSnapshot rejects incomplete and ambiguous source trees before publishing', async (t) => {
  const withoutHome = fixture().map((item) => ({ ...item, files: new Map(item.files) }));
  withoutHome[2].files.delete('Home.md');
  const output = mkdtempSync(path.join(tmpdir(), 'wiki-portal-invalid-'));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  await assert.rejects(() => buildSnapshot(withoutHome, output), /Home\.md/i);

  const collisions = fixture();
  collisions[1] = wiki('desktop', 'Desktop', revision('b'), {
    'Home.md': '# Desktop',
    'One.md': '# Same route',
    'one.md': '# Same route too',
  });
  await assert.rejects(() => buildSnapshot(collisions, output), /ambiguous|collision/i);
});

test('buildSnapshot removes stale generated docs when a complete newer source snapshot no longer has a page', async (t) => {
  const output = mkdtempSync(path.join(tmpdir(), 'wiki-portal-replacement-'));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  await buildSnapshot(fixture(), output);

  const replacement = fixture();
  replacement[1].files.delete('NOTICE.md');
  replacement[1].commit = revision('d');
  const next = await buildSnapshot(replacement, output);
  const disk = json<any>(path.join(output, 'snapshot.json'));
  const desktop = disk.products.find((product: any) => product.id === 'desktop');

  assert.equal(next.products.find((product: any) => product.id === 'desktop').pages.some((page: any) => page.title === 'NOTICE'), false);
  assert.equal(desktop.pages.some((page: any) => page.title === 'NOTICE'), false);
});


test('readGitTree accepts only supported tracked files from an isolated local repository', async (t) => {
  const repository = mkdtempSync(path.join(tmpdir(), 'wiki-portal-git-fixture-'));
  t.after(() => rmSync(repository, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', repository]);
  execFileSync('git', ['-C', repository, 'config', 'user.email', 'test@example.invalid']);
  execFileSync('git', ['-C', repository, 'config', 'user.name', 'Test Fixture']);
  mkdirSync(path.join(repository, 'assets'));
  writeFileSync(path.join(repository, 'Home.md'), '# Home\n');
  writeFileSync(path.join(repository, 'assets', 'guide.png'), 'not decoded by this reader');
  writeFileSync(path.join(repository, 'ignored.txt'), 'not wiki source');
  execFileSync('git', ['-C', repository, 'add', '.']);
  execFileSync('git', ['-C', repository, 'commit', '--quiet', '-m', 'fixture']);

  const tree = await readGitTree(repository);
  assert.match(tree.commit, /^[0-9a-f]{40}$/);
  assert.equal(tree.files.has('Home.md'), true);
  assert.equal(tree.files.has('assets/guide.png'), true);
  assert.equal(tree.files.has('ignored.txt'), false);
  await assert.rejects(() => readGitTree('relative-fixture'), /absolute/i);
});
