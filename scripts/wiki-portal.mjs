import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderPage, slugFor } from './wiki-render.mjs';
import { readWikis } from './wiki-source.mjs';

const sources = new Map([
  ['self-hosted', 'Self-Hosted'],
  ['desktop', 'Desktop'],
  ['mobile', 'Mobile'],
]);
const decoder = new TextDecoder('utf-8', { fatal: true });

function listPages(wiki, routes) {
  const source = 'https://github.com/Concord-Voice/' + wiki.name + '/wiki';
  const pages = [];
  for (const file of [...wiki.files.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
    if (!/\.md$/i.test(file) || /^_(Sidebar|Footer)\.md$/i.test(file)) continue;
    const name = file.slice(0, -3);
    if (/[/\\\p{Cc}]/u.test(name)) throw new Error('Unsupported wiki page path');
    const key = slugFor(name);
    const slug = key === 'home' ? '' : key;
    const url = '/docs/' + wiki.id + '/' + (slug ? slug + '/' : '');
    const route = wiki.id + '/' + key;
    if (routes.has(route)) throw new Error('Duplicate wiki route collision at ' + url);
    routes.set(route, url);
    pages.push({
      file, slug, url, source: source + '/' + encodeURIComponent(name),
      title: slug ? name.replaceAll('-‐-', ' — ').replaceAll('-', ' ') : wiki.name,
    });
  }
  if (!wiki.files.has('Home.md')) throw new Error('Missing Home.md for ' + wiki.name);
  return { id: wiki.id, name: wiki.name, source, pages };
}

async function generate(wikis, root) {
  const routes = new Map();
  if (wikis.length !== sources.size) throw new Error('Expected exactly three wiki sources');
  const products = [];
  for (const [id, name] of sources) {
    const wiki = wikis.find((w) => w.id === id);
    if (wiki?.name !== name || !/^[0-9a-f]{40}$/.test(wiki.commit)) {
      throw new Error('Missing or invalid wiki source for ' + id);
    }
    products.push(listPages(wiki, routes));
  }

  const docs = path.join(root, 'public', 'docs');
  const mediaDir = path.join(docs, 'media');
  await mkdir(mediaDir, { recursive: true });
  const manifest = { schemaVersion: 1, generatedAt: new Date().toISOString(), wikis: {} };
  const search = [];
  const images = new Map();
  for (const product of products) {
    const wiki = wikis.find((w) => w.id === product.id);
    const render = (file, page) => renderPage({
      body: decoder.decode(wiki.files.get(file)), page, wiki, routes, mediaDir, images,
      isSidebar: file === '_Sidebar.md',
    });
    for (const page of product.pages) {
      const { html, text } = await render(page.file, page);
      page.html = html;
      delete page.file;
      search.push({ product: wiki.name, title: page.title, url: page.url, text });
    }
    const home = product.pages.find((p) => !p.slug);
    product.sidebarHtml = wiki.files.has('_Sidebar.md') ? (await render('_Sidebar.md', home)).html : '';
    manifest.wikis[wiki.id] = {
      repository: 'Concord-Voice/' + wiki.name, commit: wiki.commit, pageCount: product.pages.length,
    };
  }
  const data = JSON.stringify(search);
  const index = 'search-' + createHash('sha256').update(data).digest('hex').slice(0, 16) + '.json';
  const snapshot = { products, searchUrl: '/docs/' + index };
  await writeFile(path.join(docs, index), data);
  await writeFile(path.join(docs, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(path.join(root, 'snapshot.json'), JSON.stringify(snapshot));
  return snapshot;
}

// Build into a sibling directory. Incomplete reads never replace a working
// snapshot, and deletions cannot leave files behind in the next output.
export async function buildSnapshot(wikis, outputDir, publicDir = path.join(outputDir, 'public')) {
  const target = path.resolve(outputDir);
  await mkdir(path.dirname(target), { recursive: true });
  const temp = await mkdtemp(target + '.tmp-');
  try {
    const snapshot = await generate(wikis, temp);
    await mkdir(target, { recursive: true });
    const assets = path.join(publicDir, 'docs');
    await mkdir(path.dirname(assets), { recursive: true });
    // Never replace an existing directory without our generated manifest.
    try {
      const previous = JSON.parse(await readFile(path.join(assets, 'manifest.json'), 'utf8'));
      if (previous.schemaVersion !== 1 || !previous.wikis) throw new Error('Unknown docs assets');
      await rename(assets, path.join(temp, 'previous'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      // A nonempty, unowned directory will cause the rename below to fail.
    }
    await rename(path.join(temp, 'public', 'docs'), assets);
    await rename(path.join(temp, 'snapshot.json'), path.join(target, 'snapshot.json'));
    return snapshot;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wikis = await readWikis();
  const { products } = await buildSnapshot(wikis, '.wiki-portal', 'public');
  for (const product of products) console.log('[wiki]', product.name, product.pages.length, 'pages');
}
