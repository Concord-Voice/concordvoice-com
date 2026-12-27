import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { svgoOptimizer } from 'astro/config';

test('Astro inlines SVG styles only on paths matching the child selector', async () => {
  const optimizer = svgoOptimizer({ plugins: ['inlineStyles'] });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">
    <style>g > path.primary { fill: red }</style>
    <g>
      <path class="primary" d="M0 0h1v1z"/>
      <path d="M2 0h1v1z"/>
    </g>
    <path class="primary" d="M4 0h1v1z"/>
  </svg>`;

  const result = await optimizer.optimize(svg, 'icon.svg');
  const paths = result.match(/<path\b[^>]*>/g) ?? [];

  assert.equal(paths.length, 3);
  assert.match(paths[0], /fill:\s*red/);
  assert.doesNotMatch(paths[1], /fill:/);
  assert.doesNotMatch(paths[2], /fill:/);
  assert.doesNotMatch(result, /<style\b/);
});

// SVGO passes its own adapter. Exercise the same css-select installation without it.
test('the default selector adapter handles tags, text and sibling traversal', () => {
  const fromAstro = createRequire(import.meta.resolve('astro/config'));
  const fromSvgo = createRequire(fromAstro.resolve('svgo'));
  const fromSelector = createRequire(fromSvgo.resolve('css-select'));
  const { selectOne, selectAll, is } = fromSvgo('css-select');
  const { Element, Text } = fromSelector('domhandler');

  const text = new Text('Hello');
  const first = new Element('p', { class: 'intro' }, [text]);
  const second = new Element('p', { class: 'next' });
  const root = new Element('div', { id: 'content' }, [first, second]);
  text.parent = first;
  first.parent = root;
  second.parent = root;
  first.next = second;
  second.prev = first;

  assert.equal(selectOne('p.intro', root), first);
  assert.deepEqual(selectAll('p', root), [first, second]);
  assert.ok(is(second, 'div#content > p.intro + p.next'));
  assert.ok(is(first, 'p:contains(Hello)'));
});
