import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { test, type TestContext } from 'node:test';
import { tmpdir } from 'node:os';
import path from 'node:path';

import sharp from 'sharp';
import { mirrorImage } from './wiki-source.mjs';

// A valid, transparent 1x1 PNG. It is a deterministic inert fixture, not an external asset.
const onePixelPng = await sharp({ create: { width: 1, height: 1, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
const attachment = 'https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc';

function outputDirectory(t: TestContext) {
  const output = mkdtempSync(path.join(tmpdir(), 'wiki-image-test-'));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  return output;
}

test('mirrorImage writes a supported local wiki raster under a content-addressed local docs path', async (t) => {
  const output = outputDirectory(t);
  const wiki = {
    files: new Map([
      ['assets/example.png', onePixelPng],
      ['assets/guide image.png', onePixelPng],
    ]),
  };
  const url = await mirrorImage('./assets/example.png', wiki, output);

  assert.match(url!, /^\/docs\/media\/[0-9a-f]{64}\.png$/);
  assert.deepEqual(readFileSync(path.join(output, path.basename(url!))), onePixelPng);
  assert.equal(await mirrorImage('assets/example.png', wiki, output), url);
  assert.equal(await mirrorImage('./assets/guide%20image.png', wiki, output), url);
  assert.equal(await mirrorImage('./assets/%ZZ.png', wiki, output), null);
  assert.equal(await mirrorImage('assets/example.svg', { files: new Map() }, output), null);
  assert.equal(await mirrorImage('../outside.png', { files: new Map() }, output), null);
  assert.equal(await mirrorImage('./assets/%2e%2e/assets/example.png', wiki, output), null);
});

test('mirrorImage follows only an approved attachment redirect and never calls fetch for unsupported URLs', async (t) => {
  const output = outputDirectory(t);
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (input) => {
    calls.push(String(input));
    if (calls.length === 1) return new Response(null, { status: 302, headers: { location: 'https://github-production-user-asset-6210df.s3.amazonaws.com/object' } });
    return new Response(onePixelPng, { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(onePixelPng.length) } });
  };

  const url = await mirrorImage(attachment, { files: new Map() }, output);
  assert.match(url!, /^\/docs\/media\/[0-9a-f]{64}\.png$/);
  assert.equal(calls.length, 2);
  assert.equal(await mirrorImage('https://example.test/image.png', { files: new Map() }, output), null);
  assert.equal(calls.length, 2);
});

test('mirrorImage fails closed when an approved attachment reply is empty or redirects away from approved hosts', async (t) => {
  const output = outputDirectory(t);
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => new Response(null, { status: 200 });
  await assert.rejects(() => mirrorImage(attachment, { files: new Map() }, output), /body/i);

  globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://example.test/object' } });
  await assert.rejects(() => mirrorImage(attachment, { files: new Map() }, output), /unapproved/i);
});
