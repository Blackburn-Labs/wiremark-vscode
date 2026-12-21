import { test } from 'node:test';
import assert from 'node:assert/strict';
import { namespaceSvg } from './namespaceSvg.ts';

test('namespaces definitions and matching fragment attributes of any name', () => {
  const svg = `<svg><defs><linearGradient id="paint"/><mask id='mask'/><marker id="arrow"/><path id="shape"/></defs><path fill="url(#paint)" mask="url( '#mask' )" style="marker-end: url(#arrow)"/><use href="#shape"/><use xlink:href='#shape'/><a href="#outside"/><image href="https://example.com/image.svg#shape"/><style>.node { fill: url(#paint) }</style><text data-wm-id="paint">paint url(#paint) &lt;id=&quot;paint&quot;&gt;</text></svg>`;
  const result = namespaceSvg(svg, 'fence-');
  for (const id of ['paint', 'mask', 'arrow', 'shape']) {
    assert.match(result, new RegExp(`id=["']fence-${id}["']`));
  }
  assert.match(result, /fill="url\(#fence-paint\)"/);
  assert.match(result, /mask="url\('#fence-mask'\)"/);
  assert.match(result, /marker-end: url\(#fence-arrow\)/);
  assert.match(result, /href="#fence-shape"/);
  assert.match(result, /xlink:href='#fence-shape'/);
  assert.match(result, /href="#outside"/);
  assert.match(result, /https:\/\/example.com\/image.svg#shape/);
  assert.match(result, /\.node \{ fill: url\(#fence-paint\) \}/);
  assert.match(result, /<text data-wm-id="paint">paint url\(#paint\) &lt;id=&quot;paint&quot;&gt;<\/text>/);
});
