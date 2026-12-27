import { test } from "node:test";
import assert from "node:assert/strict";
import MarkdownIt from "markdown-it";
import { wiremarkPlugin, type WiremarkTheme } from "./wiremarkPlugin.ts";

const LOGIN = [
  "Wireframe mobile",
  "  Stack column gap=2",
  '    Typography h4 "Sign in"',
  '    Button "Sign in" contained',
].join("\n");

function renderMd(markdown: string, theme: WiremarkTheme = "light"): string {
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => theme });
  return md.render(markdown);
}

test("renders a wireframe fence as inline SVG", () => {
  const html = renderMd("```wireframe\n" + LOGIN + "\n```\n");
  assert.match(html, /<div class="wiremark">\s*<svg[\s\S]*<\/svg>\s*<\/div>/);
  assert.doesNotMatch(html, /<pre><code/);
});

test("renders a wiremark fence as inline SVG", () => {
  const html = renderMd("```wiremark\n" + LOGIN + "\n```\n");
  assert.match(html, /<div class="wiremark">\s*<svg[\s\S]*<\/svg>\s*<\/div>/);
  assert.doesNotMatch(html, /<pre><code/);
});

test("leaves other fences to the default renderer", () => {
  const html = renderMd("```js\nconst a = 1;\n```\n");
  assert.match(html, /<pre><code class="language-js">const a = 1;/);
  assert.doesNotMatch(html, /<svg/);
});

test("ignores trailing info after the language name", () => {
  const html = renderMd("```wireframe title\n" + LOGIN + "\n```\n");
  assert.match(html, /<div class="wiremark">/);
});

test("reads the theme at render time, not at plugin setup", () => {
  let theme: WiremarkTheme = "light";
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => theme });
  const src = "```wireframe\n" + LOGIN + "\n```\n";
  const light = md.render(src);
  theme = "dark";
  const dark = md.render(src);
  assert.notEqual(light, dark);
  assert.doesNotMatch(light, /#1e2127/i);
  assert.match(dark, /#1e2127/i);
  theme = 'light';
  assert.equal(md.render(src), light, 'switching back restores identical light output');
});

test("shows a structural error inline instead of throwing", () => {
  const html = renderMd(
    "```wireframe\nWireframe\n\tNotAComponent <script>\n```\n",
  );
  assert.match(html, /<pre class="wiremark-error">wiremark: /);
  assert.doesNotMatch(html, /<script>/);
});

function assertLocalSvgReferences(html: string): string[] {
  const svgs = html.match(/<svg\b[\s\S]*?<\/svg>/g) ?? [];
  const allIds: string[] = [];
  for (const svg of svgs) {
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    const references = [...svg.matchAll(/url\(#([^\s)]+)\)/g)].map(match => match[1]);
    assert.ok(ids.length > 0);
    assert.ok(references.length > 0);
    for (const reference of references) assert.ok(ids.includes(reference), reference);
    allIds.push(...ids);
  }
  assert.equal(new Set(allIds).size, allIds.length, 'SVG IDs must be unique across fences');
  return svgs;
}

test("isolates mixed-size fences, aliases, and multiple frames on reorder and refresh", () => {
  const mobile = '```wireframe\nWireframe mobile\n```\n';
  const large = '```wiremark\nWireframe w=800 h=600\n  Box 760 480\n  Box 760 60 solid\n    Typography "Right edge"\n\nWireframe w=900 h=700\n```\n';
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => 'light' });
  for (const source of [mobile + large, large + mobile, mobile + large]) {
    const svgs = assertLocalSvgReferences(md.render(source));
    assert.equal(svgs.length, 2);
    const largeSvg = svgs.find(svg => svg.includes('Right edge'))!;
    assert.ok(largeSvg);
    assert.match(largeSvg, /<clipPath id="[^"]+"><rect x="0" y="0" width="800" height="600"/);
    assert.match(largeSvg, /<clipPath id="[^"]+"><rect x="0" y="0" width="900" height="700"/);
    assert.ok(!largeSvg.includes('width="375" height="812"'));
  }
});

test("identical fences have distinct IDs within a document and stable HTML on refresh", () => {
  const fence = '```wireframe\nWireframe mobile\n```\n';
  const source = fence + fence + fence.replace('```wireframe', '```wiremark');
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => 'light' });
  const env = {};
  const first = md.render(source, env);
  assert.equal(assertLocalSvgReferences(first).length, 3);
  assert.equal(md.render(source, env), first);
  assert.equal(md.render(source), first);
  assert.equal(renderMd(source), first, 'renderer instance does not alter document namespaces');
});

test("paragraph and unrelated fence edits preserve existing SVGs", () => {
  const fence = '```wireframe\nWireframe mobile\n```\n';
  const alias = '```wiremark\nWireframe w=800 h=600\n```\n';
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => 'light' });
  const before = md.render('Before\n\n' + fence + '\nBetween\n\n' + alias);
  const after = md.render('# Added heading\n\nEdited paragraph\n\n```js\nconst x = 1;\n```\n\n'
    + fence + '\n- New list item\n\nChanged paragraph\n\n' + alias);
  assert.notEqual(before, after, 'the Markdown document changed');
  assert.deepEqual(assertLocalSvgReferences(after), assertLocalSvgReferences(before));
});
