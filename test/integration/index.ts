import assert from 'node:assert/strict';
import * as vscode from 'vscode';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const attribute = (tag: string, name: string): string | undefined =>
  tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const hasClass = (tag: string, name: string): boolean =>
  (attribute(tag, 'class') ?? '').split(/\s+/).includes(name);

/** Inspect actual built-in-engine HTML without importing the standalone plugin. */
function assertPreview(html: string, source: string): void {
  const blocks = [...html.matchAll(/(<div\b[^>]*>)([\s\S]*?)<\/div>/g)]
    .filter(match => hasClass(match[1], 'wiremark') || hasClass(match[1], 'wiremark-error-container'));
  const fenceLines = source.split('\n').flatMap((line, index) =>
    /^```(?:wireframe|wiremark)\s*$/.test(line) ? [index] : []);
  assert.equal(blocks.length, fenceLines.length, 'Each Wiremark fence has its own wrapper');
  assert.equal(blocks.length, 5);
  for (let index = 0; index < blocks.length; index++) {
    const [_, tag, body] = blocks[index];
    // VS Code excludes bare PRE markers. Successful and failed fences must
    // carry markers on a discoverable DIV with the original zero-based line.
    assert.ok(hasClass(tag, 'code-line'), `Fence ${index} retains code-line`);
    assert.equal(attribute(tag, 'data-line'), String(fenceLines[index]));
    assert.equal((tag.match(/\sclass=/g) ?? []).length, 1);
    if (hasClass(tag, 'wiremark-error-container')) {
      assert.match(body, /<pre\b[^>]*class="wiremark-error">wiremark: /);
      assert.match(body, /Source lines are 1-based within this fence\./);
      assert.doesNotMatch(body, /<svg\b|wiremark-diagnostics/);
    } else {
      assert.match(body, /<svg\b/);
      if (!body.includes('DoesNotExist')) assert.doesNotMatch(body, /wiremark-diagnostics/);
    }
  }

  const svgs = html.match(/<svg\b[\s\S]*?<\/svg>/g) ?? [];
  assert.equal(svgs.length, 4, 'Both aliases, multiple frames, warning SVG and later valid fence render');
  const allIds: string[] = [];
  for (const svg of svgs) {
    const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    const references = [
      ...[...svg.matchAll(/url\(\s*["']?#([^\s)"']+)["']?\s*\)/g)].map(match => match[1]),
      ...[...svg.matchAll(/\s(?:xlink:)?href=["']#([^"']+)["']/g)].map(match => match[1]),
    ];
    assert.ok(ids.length > 0, 'Generated clipping definitions must exist');
    assert.ok(references.length > 0, 'Generated clipping references must exist');
    assert.equal(new Set(ids).size, ids.length, 'IDs within each SVG must be unique');
    for (const reference of references) assert.ok(ids.includes(reference), `Fragment ${reference} resolves inside its own SVG`);
    allIds.push(...ids);
  }
  assert.equal(new Set(allIds).size, allIds.length, 'No IDs collide across fences');
  const large = svgs.find(svg => svg.includes('Right edge'));
  assert.ok(large, 'The wide frame retains its edge content');
  assert.match(large, /<clipPath id="[^"]+"><rect x="0" y="0" width="800" height="600"/);
  assert.match(large, /<clipPath id="[^"]+"><rect x="0" y="0" width="900" height="700"/);
  assert.doesNotMatch(large, /<clipPath[^>]*><rect[^>]*width="375"/);

  const panels = [...html.matchAll(/<ul class="wiremark-diagnostics"[^>]*>([\s\S]*?)<\/ul>/g)];
  assert.equal(panels.length, 1, 'Warning-free fences have no empty panels');
  const warningBlock = blocks.find(match => match[2].includes('wiremark-diagnostics'));
  assert.ok(warningBlock);
  assert.match(warningBlock[2], /<svg[\s\S]*<\/svg><ul class="wiremark-diagnostics"/);
  assert.equal((panels[0][1].match(/<li>/g) ?? []).length, 2);
  assert.match(panels[0][1], /class="wiremark-diagnostic-warning">warning<\/strong> \(line 2 within this fence\): unknown icon &quot;DoesNotExist&quot;/);
  assert.match(panels[0][1], /class="wiremark-diagnostic-warning">warning<\/strong> \(line 1 within this fence\): background frame &quot;#missing&quot; not found/);
  assert.equal((html.match(/<pre\b[^>]*class="[^"]*\bwiremark-error\b[^"]*"/g) ?? []).length, 1);
  assert.match(html.replace(/<[^>]*>/g, ''), /const untouched = 42;/);
  assert.match(html, /language-js/);
  assert.doesNotMatch(html, /language-wireframe|language-wiremark/);
  assert.match(html, /After the invalid fence/);
  assert.match(html, /After all fences\./);
}

/** Runs in the real extension host, loading the bundled extension via its manifest. */
async function smoke(): Promise<void> {
  const manifest = JSON.parse(readFileSync(resolve(__dirname, '../../../package.json'), 'utf8'));
  const extension = vscode.extensions.getExtension(`${manifest.publisher}.${manifest.name}`);
  assert.ok(extension, 'Development extension must be discoverable by manifest ID');
  assert.match(extension.packageJSON.main, /dist\/vscodeExtension\.js$/);
  const markdown = vscode.extensions.getExtension('vscode.markdown-language-features');
  assert.ok(markdown, 'Built-in Markdown extension must be available');
  await markdown.activate();

  const fixture = vscode.Uri.joinPath(extension.extensionUri, 'test/fixtures/preview.md');
  const document = await vscode.workspace.openTextDocument(fixture);
  await vscode.window.showTextDocument(document);
  await vscode.commands.executeCommand('markdown.showPreviewToSide', fixture);
  const renderDocument = async (document: vscode.TextDocument): Promise<string> => {
    const html = await vscode.commands.executeCommand<string>('markdown.api.render', document);
    assert.ok(html, 'Built-in Markdown engine must return rendered HTML');
    return html;
  };
  const html = await renderDocument(document);
  assert.equal(extension.isActive, true, 'Markdown must activate our bundled contribution');
  assert.equal(typeof extension.exports.extendMarkdownIt, 'function');
  assertPreview(html, document.getText());
  await vscode.commands.executeCommand('markdown.preview.refresh');
  const refreshedHtml = await renderDocument(document);
  assertPreview(refreshedHtml, document.getText());
  assert.equal(refreshedHtml, html, 'Refresh preserves identical HTML without replacing unchanged SVGs');

  const source = document.getText();
  const fences = [...source.matchAll(/^```[^\n]*\n[\s\S]*?^```/gm)].map(match => match[0]);
  const reorderedSource = '# Reordered preview\n\nAfter the invalid fence\n\n' + fences.reverse().join('\n\n') + '\n\nAfter all fences.\n';
  const reordered = await vscode.workspace.openTextDocument({ language: 'markdown', content: reorderedSource });
  await vscode.window.showTextDocument(reordered);
  await vscode.commands.executeCommand('markdown.showPreviewToSide', reordered.uri);
  const reorderedHtml = await renderDocument(reordered);
  assertPreview(reorderedHtml, reorderedSource);
  await vscode.commands.executeCommand('markdown.preview.refresh');
  const reorderedRefreshHtml = await renderDocument(reordered);
  assertPreview(reorderedRefreshHtml, reorderedSource);
  assert.equal(reorderedRefreshHtml, reorderedHtml, 'Refresh after reordering preserves identical HTML');
  console.log('PASS: bundled activation, aliases, local SVG references, source markers, diagnostics, error isolation, reorder and refresh');
}

export async function run(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      smoke(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Preview integration timed out after 60 seconds')), 60_000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
