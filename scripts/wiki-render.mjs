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
    attributes: {
      a: ['href', 'title'], img: ['src', 'alt', 'title'], ol: ['start'],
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
  });
}

export async function renderPage({ body, page, wiki, routes, mediaDir, images }) {
  const tree = await markdown.run(markdown.parse(body));
  const slugger = new GithubSlugger();
  const pictures = [];
  const parts = [];
  visit(tree, (node) => {
    if (node.type === 'text') parts.push(node.value);
    if (node.type !== 'element') return;
    if (/^h[1-6]$/.test(node.tagName)) {
      node.properties.id = 'wiki-' + slugger.slug(toString(node));
      if (node.tagName === 'h1') node.tagName = 'h2';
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
