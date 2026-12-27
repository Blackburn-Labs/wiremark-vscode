import { test } from "node:test";
import assert from "node:assert/strict";
import MarkdownIt from "markdown-it";
import { wiremarkPlugin, type WiremarkTheme } from "./wiremarkPlugin.ts";
import { renderDiagnostics } from "./renderDiagnostics.ts";
import type { Diagnostic } from "@wiremark/core";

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

for (const language of ['wireframe', 'wiremark']) {
  for (const invalid of [false, true]) {
    test(`preserves safe source markers for ${language} ${invalid ? 'errors' : 'SVGs'}`, () => {
      const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => 'light' });
      const content = invalid ? 'Wireframe\n\tNotAComponent <script>' : LOGIN;
      const tokens = md.parse(`Before\n\n\`\`\`${language}\n${content}\n\`\`\`\n\nAfter`, {});
      const fence = tokens.find(token => token.type === 'fence')!;
      fence.attrSet('data-line', String(fence.map![0]));
      fence.attrSet('class', 'custom code-line');
      fence.attrSet('dir', 'auto');
      fence.attrSet('data-note', '\"><b>&\'');
      const originalAttrs = JSON.stringify(fence.attrs);
      const html = md.renderer.render(tokens, md.options, {});
      const wrapper = html.match(/<div\b[^>]*>/)![0];
      assert.match(wrapper, /data-line="2"/);
      assert.match(wrapper, /class="custom code-line wiremark(?:-error-container)?"/);
      assert.equal((wrapper.match(/\bclass=/g) ?? []).length, 1);
      assert.match(wrapper, /dir="auto"/);
      assert.match(wrapper, /data-note="&quot;&gt;&lt;b&gt;&amp;'"/);
      assert.doesNotMatch(html, /<b>|<script>/);
      // DIV markers are discoverable by VS Code's scroll-sync; bare PRE
      // markers are explicitly skipped by its getCodeLineMap implementation.
      assert.match(wrapper, /^<div\b/);
      assert.match(html, invalid ? /<pre class="wiremark-error">/ : /<svg\b/);
      assert.match(html, /<p>After<\/p>/);
      assert.equal(JSON.stringify(fence.attrs), originalAttrs, 'cached token attributes must not change');
      assert.equal(md.renderer.render(tokens, md.options, {}), html, 'repeated render must preserve identical HTML and source markers');
    });
  }
}

test('keeps markers attached to multiple fence positions and delegates other fences unchanged', () => {
  const md = new MarkdownIt().use(wiremarkPlugin, { getTheme: () => 'light' });
  const source = `# Heading\n\n\`\`\`wireframe\n${LOGIN}\n\`\`\`\n\n\`\`\`wiremark\nWireframe\n\tInvalid\n\`\`\`\n\n\`\`\`js\nconst a = 1;\n\`\`\``;
  const tokens = md.parse(source, {});
  const fences = tokens.filter(token => token.type === 'fence');
  for (const token of fences) {
    token.attrSet('data-line', String(token.map![0]));
    token.attrSet('class', 'code-line');
  }
  const html = md.renderer.render(tokens, md.options, {});
  const wrappers = [...html.matchAll(/<div\b[^>]*>/g)].map(match => match[0]);
  assert.equal(wrappers.length, 2);
  assert.match(wrappers[0], new RegExp(`data-line="${fences[0].map![0]}"`));
  assert.match(wrappers[1], new RegExp(`data-line="${fences[1].map![0]}"`));
  assert.notEqual(fences[0].map![0], fences[1].map![0]);
  const expectedJs = new MarkdownIt().renderer.rules.fence!;
  const jsHtml = expectedJs(tokens, tokens.indexOf(fences[2]), md.options, {}, md.renderer);
  assert.ok(html.endsWith(jsHtml));
  assert.doesNotMatch(jsHtml, /wiremark/);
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

const WARNINGS = "Wireframe background=#missing\n  Icon DoesNotExist";

for (const alias of ["wireframe", "wiremark"]) {
  test(`${alias} retains SVG and shows each warning with fence-relative lines`, () => {
    const html = renderMd(`Intro\n\n\`\`\`${alias}\n${WARNINGS}\n\`\`\`\n`);
    assert.match(html, /<svg[\s\S]*<\/svg><ul class="wiremark-diagnostics"/);
    assert.equal((html.match(/<li>/g) ?? []).length, 2);
    assert.match(html, /warning<\/strong> \(line 2 within this fence\): unknown icon &quot;DoesNotExist&quot;/);
    assert.match(html, /warning<\/strong> \(line 1 within this fence\): background frame &quot;#missing&quot; not found/);
  });
}

test("warning-free output has no diagnostic panel", () => {
  const html = renderMd(`\`\`\`wireframe\n${LOGIN}\n\`\`\`\n`);
  assert.doesNotMatch(html, /wiremark-diagnostic/);
});

test("core warning messages containing HTML display as escaped text", () => {
  const html = renderMd('```wireframe\nWireframe\n  Icon "<script>&x"\n```\n');
  const panel = html.slice(html.indexOf('<ul class="wiremark-diagnostics"'));
  assert.match(panel, /unknown icon &quot;&lt;script&gt;&amp;x&quot;/);
  assert.doesNotMatch(panel, /<script>/);
});

test("diagnostics and structural errors stay within their own fences", () => {
  const html = renderMd([
    `\`\`\`wireframe\n${WARNINGS}\n\`\`\``,
    `\`\`\`wiremark\n${LOGIN}\n\`\`\``,
    '```wireframe\nWireframe\n\tBad\n```',
    '```js\nconst a = 1;\n```',
    'After all fences.',
  ].join('\n\n'));
  const blocks = [...html.matchAll(/<div class="wiremark">([\s\S]*?)<\/div>/g)];
  assert.equal(blocks.length, 2);
  assert.match(blocks[0][1], /wiremark-diagnostics/);
  assert.doesNotMatch(blocks[1][1], /wiremark-diagnostics/);
  assert.equal((html.match(/<svg\b/g) ?? []).length, 2);
  assert.match(html, /<pre class="wiremark-error">wiremark: /);
  assert.match(html, /<pre><code class="language-js">const a = 1;/);
  assert.match(html, /<p>After all fences\.<\/p>/);
});

test("diagnostics support missing locations, columns, and error severity", () => {
  const html = renderDiagnostics([
    { severity: 'warning', message: 'No source location' },
    { severity: 'error', message: 'Problem', loc: { line: 3, col: 4 } },
  ], new MarkdownIt().utils.escapeHtml);
  assert.match(html, /warning<\/strong>: No source location/);
  assert.match(html, /class="wiremark-diagnostic-error">error<\/strong> \(line 3, column 4 within this fence\): Problem/);
});

test("every diagnostic value is escaped even if upstream fields violate typings", () => {
  const diagnostics = [{
    severity: '<b>warning</b>', message: '<img src=x>&"',
    loc: { line: '<script>', col: '"&' },
  }] as unknown as Diagnostic[];
  const html = renderDiagnostics(diagnostics, new MarkdownIt().utils.escapeHtml);
  assert.match(html, /&lt;b&gt;warning&lt;\/b&gt;/);
  assert.match(html, /&lt;img src=x&gt;&amp;&quot;/);
  assert.match(html, /line &lt;script&gt;, column &quot;&amp; within this fence/);
  assert.doesNotMatch(html, /<script>|<img|<b>/);
});

for (const alias of ["wireframe", "wiremark"]) {
  test(`${alias} labels structural error lines as fence-relative and preserves later output`, () => {
    const html = renderMd([
      'Intro\n\nParagraph before the fence.',
      `\`\`\`${alias}\nWireframe\n  <script>\n\`\`\``,
      `\`\`\`wireframe\n${WARNINGS}\n\`\`\``,
      `\`\`\`wiremark\n${LOGIN}\n\`\`\``,
      'After all fences.',
    ].join('\n\n'));
    assert.match(html, /<pre class="wiremark-error">wiremark: [^<]*&lt;script&gt;[^<]*\(line 2\)\nSource lines are 1-based within this fence\.<\/pre>/);
    assert.doesNotMatch(html, /<script>/);
    assert.equal((html.match(/<svg\b/g) ?? []).length, 2);
    assert.equal((html.match(/<ul class="wiremark-diagnostics"/g) ?? []).length, 1);
    assert.match(html, /<p>After all fences\.<\/p>/);
  });
}
