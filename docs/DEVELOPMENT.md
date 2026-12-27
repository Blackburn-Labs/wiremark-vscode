# Development

Use Node.js 24.5 or newer and npm. Run `npm ci` after cloning. The fast
`npm test` command runs the renderer unit tests without VS Code; `npm run
typecheck` checks extension and integration TypeScript. No VSIX installation is
needed for development or integration testing.

The Node.js prerequisite is for development tooling, including the official
test runner; packaged extension users rely on VS Code's embedded runtime.
Release, debug, and test bundles target Node 16.17, matching
[VS Code 1.80's runtime](https://github.com/microsoft/vscode/blob/1.80.0/.nvmrc).
The minimum-version integration job exercises that compatibility rather than
assuming the build target supplies missing JavaScript APIs.

## F5 debugging

Open this repository folder in desktop VS Code. Select **Run Extension** in
Run and Debug, then press F5. The pre-launch task rebuilds
`dist/vscodeExtension.js` with source maps on every launch, including a restart.
The Extension Development Host opens `examples/demo.md`. If necessary, open
that file with File > Open File, then run **Markdown: Open Preview to the Side**
from the Command Palette. Both fence aliases should render, and the broken
block should show an inline error while the ordinary JavaScript fence remains
code.

Set a breakpoint inside the fence callback in `src/wiremarkPlugin.ts` before
opening the preview (or refresh the preview to invoke it again). Source maps
bind the breakpoint to the bundled extension. Stop, edit, and restart the
session to rebuild and test the latest source. A normal `npm run build` creates
the release bundle without source maps.

## Integration tests

Run `npm run test:integration`. This builds the extension and test entry point,
then uses the official `@vscode/test-electron` runner to download and launch a
stable VS Code runtime. Set `VSCODE_TEST_VERSION=1.80.0` to run the
minimum supported version instead, for example
`VSCODE_TEST_VERSION=1.80.0 npm run test:integration` on macOS/Linux. The first
run for each version needs network access and downloads a platform-specific
runtime into `.vscode-test/`; later runs reuse its cache.
You do not need a separately installed VS Code or an installed VSIX. Linux
needs a graphical display and the usual VS Code system libraries; on a
headless runner use `xvfb-run -a npm run test:integration`.

Each command-line run uses a fresh temporary user-data directory and extensions
directory, disables user extensions and workspace trust prompts, and removes
that profile after exit. Failures reject the test entry point and cause a
nonzero exit code. The Test workflow runs typecheck, unit tests, and packaging
once per change, plus separate integration jobs for VS Code 1.80.0 and latest
stable under Xvfb. It runs on pushes to master and on pull requests to avoid duplicate
branch and pull-request runs. Both Test and Publish workflows use Node 24.

For debugging, select **Extension Tests** and press F5. Its pre-launch task
builds both bundles with source maps; breakpoints can be set in
`test/integration/index.ts` and the extension source. This configuration uses
the editor's runtime and a separate `.vscode-test/debug-user-data` profile, not
your personal settings or installed extensions. Delete `.vscode-test/debug-*`
between sessions if you want to reset that debugging profile.

The smoke suite opens a fixture in the built-in Markdown preview and calls
`markdown.api.render`, the built-in Markdown extension's rendering command. It
asserts the returned HTML and activation of the actual bundled contribution,
without directly importing or invoking our plugin. Assertions cover both
aliases, SVG output, inline structural errors, later valid fences and text,
and ordinary JavaScript fences. The command is owned by VS Code; if VS Code
changes its rendering interface, update the harness. Additional integration
regressions can extend `test/integration/index.ts` and `test/fixtures/preview.md`.

These checks observe the real preview rendering pipeline's HTML; they do not
inspect Chromium webview pixels, layout, scroll events, or theme repainting.
Perform these manual checks in the development host:

- Switch between light, dark, and high contrast themes with the preview open;
  confirm the SVG colors refresh and errors remain readable.
- Add multiple fences with different frame sizes and both aliases. Check that
  content at the right and bottom edges remains visible. Reorder fences and
  refresh, checking clipping again.
- In a long document, scroll in both editor and preview and navigate back to
  source from valid and invalid fences. Check that source-line markers keep
  the correct fence aligned.

## Packaging and release

`npm run package` runs typecheck, unit tests and a release build before creating
a VSIX. Integration tests are separate because they require a display and a
runtime download. Downloaded runtimes, profiles, source maps, test bundles,
fixtures, launch configurations and scripts are excluded from the VSIX.

Publishing a GitHub release runs `.github/workflows/publish.yml`. It takes the version from the release tag (`v1.2.3` → `1.2.3`), runs typecheck, tests and build, publishes to the VS Code Marketplace with `vsce publish --oidc` (Trusted Publishing, no token), and attaches the `.vsix` to the release.

To release: on GitHub, go to Releases → Draft a new release, create a new tag such as `v0.1.2` on `master`, write the notes (or click "Generate release notes"), and publish. A draft or a tag on its own does not publish anything.

The version in `package.json` is not used for releases; bump it when convenient so local builds carry a sensible version.

`vsce publish` does not run `npm run build`. To publish by hand, build first, or upload the `.vsix` from `npm run package` on the publisher page.
