import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, extname, isAbsolute, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import sharp from 'sharp';

const execFileAsync = promisify(execFile);
const MAX_WIKI_FILE_BYTES = 2 * 1024 * 1024;
const MAX_WIKI_TOTAL_BYTES = 12 * 1024 * 1024;
const MAX_WIKI_FILES = 256;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const GIT_TIMEOUT_MS = 30_000;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;

const WIKIS = [
  { id: 'self-hosted', name: 'Self-Hosted', gitUrl: 'https://github.com/Concord-Voice/Self-Hosted.wiki.git' },
  { id: 'desktop', name: 'Desktop', gitUrl: 'https://github.com/Concord-Voice/Desktop.wiki.git' },
  { id: 'mobile', name: 'Mobile', gitUrl: 'https://github.com/Concord-Voice/Mobile.wiki.git' },
];
const SUPPORTED_WIKI_EXTENSIONS = new Set(['.md', '.png', '.jpg', '.jpeg', '.webp', '.gif']);
const SUPPORTED_IMAGE_FORMATS = new Map([['png', 'png'], ['jpeg', 'jpg'], ['webp', 'webp'], ['gif', 'gif']]);
const GITHUB_ATTACHMENT_PATH = /^\/user-attachments\/assets\/[0-9a-f-]{36}$/i;
const GITHUB_ATTACHMENT_HOSTS = new Set(['github.com', 'github-production-user-asset-6210df.s3.amazonaws.com']);

function gitEnvironment() {
  return {
    PATH: process.env.PATH,
    HOME: '/var/empty',
    XDG_CONFIG_HOME: '/var/empty',
    CURL_HOME: '/var/empty',
    LANG: 'C',
    LC_ALL: 'C',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
    GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: process.platform === 'win32' ? 'cmd /c exit 1' : '/usr/bin/false',
  };
}

async function git(args, options = {}) {
  try {
    const { stdout } = await execFileAsync('git', ['-c', 'credential.helper=', ...args], {
      cwd: options.cwd,
      env: gitEnvironment(),
      encoding: 'buffer',
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: MAX_WIKI_TOTAL_BYTES * 2,
    });
    return stdout;
  } catch {
    // Discard Git's output. A transport error can include local paths or proxy details.
    throw new Error('wiki Git command failed');
  }
}

function safeRelativePath(filePath) {
  if (typeof filePath !== 'string' || filePath.includes('\0') || isAbsolute(filePath)) return null;
  const segments = filePath.split('/');
  return segments.length > 0 && !segments.some((part) => !part || part === '.' || part === '..') ? filePath : null;
}

function isSupportedWikiFile(filePath) {
  return SUPPORTED_WIKI_EXTENSIONS.has(extname(filePath).toLowerCase());
}

function parseTree(output) {
  const paths = [];
  for (const entry of output.toString('utf8').split('\0')) {
    if (!entry) continue;
    const match = /^(\d+) (\w+) [0-9a-f]+\t(.+)$/u.exec(entry);
    if (!match) throw new Error('wiki tree contains an unparseable entry');
    const [, mode, type, filePath] = match;
    if ((mode === '100644' || mode === '100755') && type === 'blob' && isSupportedWikiFile(filePath)) {
      const safePath = safeRelativePath(filePath);
      if (!safePath) throw new Error('wiki tree contains an unsafe path');
      paths.push(safePath);
      if (paths.length > MAX_WIKI_FILES) throw new Error('wiki snapshot exceeds the file limit');
    }
  }
  return paths;
}

/** Read only regular Markdown and raster files at the captured commit. */
export async function readGitTree(repositoryPath, ref = 'HEAD') {
  if (!isAbsolute(repositoryPath)) throw new Error('wiki fixture repository path must be absolute');
  const repository = resolve(repositoryPath);
  const revision = (await git(['-C', repository, 'rev-parse', '--verify', `${ref}^{commit}`])).toString('utf8').trim();
  if (!/^[0-9a-f]{40,64}$/i.test(revision)) throw new Error('wiki revision is invalid');
  const paths = parseTree(await git(['-C', repository, 'ls-tree', '-rz', '--full-tree', revision]));
  const files = new Map();
  let totalBytes = 0;
  for (const filePath of paths) {
    const size = Number((await git(['-C', repository, 'cat-file', '-s', `${revision}:${filePath}`])).toString('utf8').trim());
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_WIKI_FILE_BYTES) throw new Error(`wiki file exceeds the size limit: ${filePath}`);
    totalBytes += size;
    if (totalBytes > MAX_WIKI_TOTAL_BYTES) throw new Error('wiki snapshot exceeds the total size limit');
    const content = await git(['-C', repository, 'show', `${revision}:${filePath}`]);
    if (content.length !== size) throw new Error(`wiki Git size mismatch: ${filePath}`);
    files.set(filePath, content);
  }
  if (!files.has('Home.md')) throw new Error('wiki is missing Home.md');
  return { commit: revision, files };
}

async function cloneWiki(wiki, destination) {
  await retry(async () => {
    await rm(destination, { recursive: true, force: true });
    await git(['clone', '--bare', '--depth=1', '--no-tags', wiki.gitUrl, destination]);
  });
  return { id: wiki.id, name: wiki.name, ...(await readGitTree(destination)) };
}

/** Reads only the three literal public product wiki remotes through anonymous HTTPS. */
export async function readWikis() {
  const workspace = await mkdtemp(join(tmpdir(), 'concord-wiki-source-'));
  try {
    const snapshots = [];
    for (const wiki of WIKIS) {
      snapshots.push(await cloneWiki(wiki, join(workspace, wiki.id)));
    }
    return snapshots;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

function isAllowedAttachmentUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com' && GITHUB_ATTACHMENT_PATH.test(parsed.pathname)
      && !parsed.username && !parsed.password && !parsed.port && !parsed.search && !parsed.hash;
  } catch {
    return false;
  }
}

function isAllowedAttachmentRedirect(value) {
  return value.protocol === 'https:' && GITHUB_ATTACHMENT_HOSTS.has(value.hostname)
    && !value.username && !value.password && !value.port;
}

async function responseBuffer(response) {
  const contentLength = response.headers.get('content-length');
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (!Number.isSafeInteger(declared) || declared < 1 || declared > MAX_IMAGE_BYTES) {
      throw new Error('wiki image is outside the size limit');
    }
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('wiki image response has no body');
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMAGE_BYTES) throw new Error('wiki image exceeds the size limit');
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

async function fetchAttachment(source) {
  if (!isAllowedAttachmentUrl(source)) return null;
  return retry(() => fetchAttachmentOnce(source));
}

async function fetchAttachmentOnce(source) {
  let target = new URL(source);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const response = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (!location) throw new Error('wiki image redirect has no location');
      target = new URL(location, target);
      if (!isAllowedAttachmentRedirect(target)) throw new Error('wiki image redirected to an unapproved host');
      continue;
    }
    if (!response.ok || !/^image\/(png|jpeg|webp|gif)\b/i.test(response.headers.get('content-type') ?? '')) {
      await response.body?.cancel();
      throw new Error('Expected a raster image body from the wiki attachment service');
    }
    if (!isAllowedAttachmentRedirect(target)) throw new Error('wiki image was fetched from an unapproved host');
    return responseBuffer(response);
  }
  throw new Error('wiki image exceeded the redirect limit');
}

async function retry(operation, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt + 1 < attempts) await new Promise((resolveAttempt) => setTimeout(resolveAttempt, 250 * (attempt + 1)));
    }
  }
  throw lastError;
}

function localWikiImage(source, wiki) {
  let decoded;
  try {
    decoded = decodeURIComponent(source);
  } catch {
    return null;
  }
  const safePath = safeRelativePath(decoded.startsWith('./') ? decoded.slice(2) : decoded);
  if (!safePath || !isSupportedWikiFile(safePath)) return null;
  return wiki?.files instanceof Map ? wiki.files.get(safePath) ?? null : null;
}

async function persistImage(bytes, outDir) {
  const image = sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS, sequentialRead: true });
  const metadata = await image.metadata();
  const extension = SUPPORTED_IMAGE_FORMATS.get(metadata.format);
  if (!extension || !metadata.width || !metadata.height) throw new Error('Expected a decodable wiki raster image');
  if (metadata.width * metadata.height > MAX_IMAGE_PIXELS) throw new Error('wiki image exceeds the pixel limit');
  await image.clone().toBuffer();
  const outputRoot = resolve(outDir);
  const filename = `${createHash('sha256').update(bytes).digest('hex')}.${extension}`;
  const destination = resolve(outputRoot, filename);

  await mkdir(outputRoot, { recursive: true });
  try {
    await writeFile(destination, bytes, { flag: 'wx' });
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    if ((await stat(destination)).size !== bytes.length) throw new Error('wiki image path collides with different content');
  }
  return `/docs/media/${basename(destination)}`;
}

/** Mirrors one supported local wiki raster or GitHub attachment. Unsupported sources return null. */
export async function mirrorImage(source, wiki, outDir) {
  if (!isAbsolute(outDir)) throw new Error('wiki image output directory must be absolute');
  if (typeof source !== 'string') return null;
  const bytes = source.startsWith('https://') ? await fetchAttachment(source) : localWikiImage(source, wiki);
  if (!bytes) return null;
  return persistImage(bytes, outDir);
}
