import assert from 'node:assert/strict';
import * as vscode from 'vscode';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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
  // This command uses the built-in preview engine and discovers contributed
  // markdown-it plugins. Do not import our renderer or activate it ourselves.
  const html = await vscode.commands.executeCommand<string>('markdown.api.render', document);
  assert.equal(extension.isActive, true, 'Markdown must activate our bundled contribution');
  assert.equal(typeof extension.exports.extendMarkdownIt, 'function');
  assert.ok(html, 'Built-in Markdown engine must return rendered HTML');
  assert.equal((html.match(/<svg\b/g) ?? []).length, 3, 'Both aliases and the valid fence after the error render SVG');
  assert.equal((html.match(/<pre\b[^>]*class="[^"]*\bwiremark-error\b[^"]*"/g) ?? []).length, 1, 'Structural error stays inline');
  assert.match(html, /wiremark: /);
  assert.match(html.replace(/<[^>]*>/g, ''), /const untouched = 42;/);
  assert.match(html, /language-js/);
  assert.doesNotMatch(html, /language-wireframe|language-wiremark/);
  assert.match(html, /After the invalid fence/);
  assert.ok(html.indexOf('wiremark-error') < html.lastIndexOf('<svg'), 'Error must not stop later rendering');
  console.log('PASS: bundled activation, both aliases, SVG, error isolation, and ordinary fences');
  await vscode.commands.executeCommand('workbench.action.closeAllEditors');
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
