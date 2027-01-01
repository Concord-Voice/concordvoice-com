import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { appendFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const products = ['Self-Hosted', 'Desktop', 'Mobile'];
const manifestUrl = 'https://concordvoice-preview.pages.dev/docs/manifest.json';
const sha = /^[a-f0-9]{40}$/;

export function revisionKey(manifest, heads) {
  if (manifest?.schemaVersion !== 1 || Object.keys(manifest.wikis ?? {}).length !== products.length ||
      Object.keys(heads ?? {}).length !== products.length) {
    throw new Error('Unexpected wiki manifest or head set');
  }
  const revisions = products.map((product) => {
    const id = product.toLowerCase();
    const published = manifest.wikis[id];
    if (published?.repository !== 'Concord-Voice/' + product ||
        typeof published.commit !== 'string' || !sha.test(published.commit)) {
      throw new Error('Invalid wiki manifest entry for ' + product);
    }
    if (typeof heads[id] !== 'string' || !sha.test(heads[id])) {
      throw new Error('Invalid public wiki head for ' + product);
    }
    return [published.commit, heads[id]];
  });
  if (revisions.every(([live, head]) => live === head)) return null;
  return createHash('sha256').update(JSON.stringify(revisions)).digest('hex').slice(0, 32);
}

export function repairDecision(attempts, now, manual = false) {
  if (manual || !attempts.length) return 'request';
  const latest = Math.max(...attempts.map((date) => Date.parse(date)));
  if (!Number.isFinite(latest)) throw new Error('Invalid repair attempt date');
  if (now - latest < 30 * 60_000) return 'wait';
  return attempts.length >= 2 ? 'failed' : 'request';
}

// This workflow runs on GitHub's Ubuntu image. Use the system packages
// directly and keep the repository token out of the anonymous Git process.
function readHeads() {
  return Object.fromEntries(products.map((name) => {
    const output = execFileSync('/usr/bin/git', [
      '-c', 'credential.helper=', 'ls-remote', '--exit-code',
      'https://github.com/Concord-Voice/' + name + '.wiki.git', 'HEAD',
    ], {
      env: { PATH: '/usr/bin:/bin', HOME: '/var/empty', GIT_CONFIG_NOSYSTEM: '1',
        GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' },
      timeout: 20_000, encoding: 'utf8',
    });
    return [name.toLowerCase(), output.split('\t')[0]];
  }));
}

function previousAttempts(name) {
  const repo = 'Concord-Voice/concordvoice-com';
  const gh = existsSync('/usr/bin/gh') ? '/usr/bin/gh' : '/usr/local/bin/gh';
  const raw = execFileSync(gh, ['api', '--paginate', '--slurp',
    'repos/' + repo + '/actions/artifacts?per_page=100&name=' + name], {
    env: { PATH: '/usr/bin:/bin', GH_TOKEN: process.env.GH_TOKEN, HOME: '/var/empty' },
    timeout: 15_000, encoding: 'utf8',
  });
  return attemptDates(JSON.parse(raw), name, process.env.GITHUB_REPOSITORY_ID);
}

export function attemptDates(pages, name, repositoryId) {
  if (!repositoryId || !Array.isArray(pages) || !pages.length ||
      pages.some((page) => !Array.isArray(page?.artifacts))) {
    throw new Error('Invalid repair artifact response or repository ID');
  }
  return pages.flatMap((page) => page.artifacts)
    .filter((a) => !a.expired && a.name === name && a.workflow_run?.head_branch === 'main' &&
      String(a.workflow_run.head_repository_id) === repositoryId)
    .map((a) => a.created_at);
}

// The secret is supplied only to the subsequent hook step. An artifact records
// an accepted POST, never a publication. The served manifest is authoritative.
async function check() {
  const response = await fetch(manifestUrl, {
    headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'ConcordVoice-Wiki-Sync/1.0' },
    signal: AbortSignal.timeout(15_000), redirect: 'error',
  });
  if (!response.ok) throw new Error('Reading deployed wiki manifest returned ' + response.status);
  const key = revisionKey(await response.json(), readHeads());
  if (!key) return console.log('All three wiki revisions are current.');
  const name = 'wiki-repair-' + key;
  const decision = repairDecision(previousAttempts(name), Date.now(), process.env.GITHUB_EVENT_NAME === 'workflow_dispatch');
  if (decision === 'wait') return console.log('Waiting for the previous request to publish.');
  if (decision === 'failed') throw new Error('Wiki revisions still differ after two requests. Check Pages before manual recovery.');
  await writeFile('wiki-request.txt', name + '\n');
  await appendFile(process.env.GITHUB_OUTPUT, 'attempt=' + name + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await check();
