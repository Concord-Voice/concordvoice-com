import assert from 'node:assert/strict';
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
