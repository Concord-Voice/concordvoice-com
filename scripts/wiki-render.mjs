import GithubSlugger from 'github-slugger';
import { toString } from 'hast-util-to-string';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { mirrorImage } from './wiki-source.mjs';

// Parse embedded images into the same tree as Markdown images. Only inert
// markup survives. All IDs, asset URLs and internal links are built below.
const markdown = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeSanitize, {
    tagNames: [
      'a', 'p', 'em', 'strong', 'del', 's', 'i', 'b', 'br', 'hr', 'blockquote', 'pre',
      'code', 'kbd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'img',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'details', 'summary', 'sup', 'sub',
    ],
    // Prefix IDs and legacy named anchors exactly as resolveLink prefixes hashes.
    clobberPrefix: 'wiki-',
    attributes: {
      '*': ['id'],
      a: ['href', 'title', 'name'], img: ['src', 'alt', 'title'], ol: ['start'],
      th: ['align'], td: ['align'], code: [['className', /^language-[\w-]+$/]],
    },
    protocols: { href: ['https', 'http', 'mailto'], src: ['https'] },
    strip: ['script', 'style', 'iframe', 'object', 'template', 'svg', 'math'],
  })
  .use(rehypeStringify);

export function slugFor(name) {
  const slug = name.normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}\p{Mark}]+/gu, '-')
    .replace(/^-|-$/g, '');
  if (!slug) throw new Error('Invalid wiki page name');
  return slug;
}

function resolveLink(href, page, routes) {
  if (!href) return null;
  let url;
  try {
    url = new URL(href, page.source);
  } catch {
    return null;
  }
  if (!['https:', 'http:', 'mailto:'].includes(url.protocol) || url.username || url.password) return null;
  if (url.origin !== 'https://github.com' || url.search) return url.href;
  const match = /^\/Concord-Voice\/([^/]+)\/wiki(?:\/([^/]*))?\/?$/i.exec(url.pathname);
  if (!match) return url.href;
  try {
    const name = decodeURIComponent(match[2] || 'Home').replace(/\.md$/i, '');
    const target = routes.get(match[1].toLowerCase() + '/' + slugFor(name));
    if (!target) {
      console.warn('[wiki] Unmapped GitHub wiki page linked from', page.url);
      return url.href;
    }
    const fragment = url.hash && '#wiki-' + url.hash.slice(1);
    return target + fragment;
  } catch {
    return url.href;
  }
}

function localImage(node, wiki, mediaDir, images) {
  const { src, alt } = node.properties;
  const key = wiki.id + '/' + src;
  if (!images.has(key)) {
    if (images.size >= 128) throw new Error('Too many unique wiki images');
    images.set(key, src ? mirrorImage(src, wiki, mediaDir) : Promise.resolve(null));
  }
  return images.get(key).then((local) => {
    const { id } = node.properties;
    if (local) {
      node.properties = { src: local, alt: alt || '', loading: 'lazy', decoding: 'async' };
    } else {
      const label = alt || 'Image on GitHub';
      let dest;
      try { dest = new URL(src); } catch { /* Unsupported relative image. */ }
      node.tagName = dest?.protocol === 'https:' && !dest.username && !dest.password ? 'a' : 'span';
      node.properties = node.tagName === 'a' ? { href: dest.href } : {};
      node.children = [{ type: 'text', value: label }];
    }
    if (id) node.properties.id = id;
  });
}

// Keep explicit targets ahead of generated slugs, even if a heading appears
// first. The responsive sidebar is rendered twice and must never own guide IDs.
function assignTargets(tree, isSidebar) {
  const reserved = new Set();
  const headings = [];
  visit(tree, 'element', (node) => {
    const { id, name } = node.properties;
    delete node.properties.name;
    delete node.properties.id;
    const target = id || name;
    if (!isSidebar && target && !/\s/u.test(target) && !reserved.has(target)) {
      node.properties.id = target;
      reserved.add(target);
    }
    if (/^h[1-6]$/.test(node.tagName)) {
      if (node.tagName === 'h1') node.tagName = 'h2';
      if (!isSidebar && !node.properties.id) headings.push(node);
    }
  });

  const slugger = new GithubSlugger();
  for (const heading of headings) {
    const text = toString(heading);
    let id = 'wiki-' + slugger.slug(text);
    while (reserved.has(id)) id = 'wiki-' + slugger.slug(text);
    heading.properties.id = id;
  }
}

export async function renderPage({ body, page, wiki, routes, mediaDir, images, isSidebar = false }) {
  const tree = await markdown.run(markdown.parse(body));
  assignTargets(tree, isSidebar);
  const pictures = [];
  const parts = [];
  visit(tree, (node) => {
    if (node.type === 'text') parts.push(node.value);
    if (node.type !== 'element') return;
    if (node.tagName === 'pre') {
      Object.assign(node.properties, { role: 'region', ariaLabel: 'Code block', tabIndex: 0 });
    }
    if (node.tagName === 'a') {
      const href = resolveLink(node.properties.href, page, routes);
      if (href) node.properties.href = href;
      else delete node.properties.href;
    }
    if (node.tagName === 'img') pictures.push(node);
    if (node.tagName === 'table' && !node.data?.wrapped) {
      const table = { ...node };
      node.tagName = 'div';
      node.properties = { className: ['table-wrap'], role: 'region', ariaLabel: 'Table', tabIndex: 0 };
      node.children = [table];
      // The original table is still visited for link and image rewriting.
      table.data = { wrapped: true };
    }
  });
  for (const picture of pictures) await localImage(picture, wiki, mediaDir, images);
  return { html: markdown.stringify(tree), text: parts.join(' ').replace(/\s+/g, ' ').trim() };
}
