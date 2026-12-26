import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface DocsPage {
  slug: string;
  title: string;
  url: string;
  source: string;
  html: string;
}

export interface DocsProduct {
  id: string;
  name: string;
  source: string;
  sidebarHtml: string;
  pages: DocsPage[];
}

export interface DocsSnapshot {
  products: DocsProduct[];
  searchUrl: string;
}

const snapshotPath = resolve(process.cwd(), '.wiki-portal/snapshot.json');
const allowedProducts = new Set(['self-hosted', 'desktop', 'mobile']);

function readSnapshot(): DocsSnapshot {
  const value: unknown = JSON.parse(readFileSync(snapshotPath, 'utf8'));
  if (!value || typeof value !== 'object' || !Array.isArray((value as DocsSnapshot).products)) {
    throw new Error('The documentation snapshot is missing its products list.');
  }

  const snapshot = value as DocsSnapshot;
  for (const product of snapshot.products) {
    if (!allowedProducts.has(product.id) || !Array.isArray(product.pages)) {
      throw new Error('The documentation snapshot contains an unsupported product.');
    }
  }
  return snapshot;
}

const snapshot = readSnapshot();

export function listDocsProducts(): DocsProduct[] {
  return snapshot.products;
}

export function findDocsPage(product: DocsProduct, slug: string): DocsPage | undefined {
  return product.pages.find((page) => page.slug === slug);
}

export function productUrl(product: DocsProduct): string {
  return `/docs/${product.id}/`;
}

export function pageUrl(product: DocsProduct, page: DocsPage): string {
  return page.url || productUrl(product) + (page.slug ? page.slug + '/' : '');
}

export function sidebarForPage(product: DocsProduct, currentUrl: string): string {
  if (!product.sidebarHtml.trim()) return '';
  const escapedUrl = currentUrl.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  const expression = new RegExp(String.raw`(<a\b[^>]*\bhref=(['"])${escapedUrl}\2[^>]*)(>)`, 'g');
  return product.sidebarHtml.replace(expression, (_, opening: string, quote: string, closing: string) =>
    /\baria-current=/.test(opening)
      ? `${opening}${closing}`
      : `${opening} aria-current=${quote}page${quote}${closing}`,
  );
}

export const docsSearchUrl = snapshot.searchUrl;
