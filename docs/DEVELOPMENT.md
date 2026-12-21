## Develop

- `src/wiremarkPlugin.ts` is a plain markdown-it plugin (no `vscode` import), tested with `npm test`.
- `src/vscodeExtension.ts` wires it in through `markdown.markdownItPlugins`.

## Release

Publishing a GitHub release runs `.github/workflows/publish.yml`. It takes the version from the release tag (`v1.2.3` → `1.2.3`), runs typecheck, tests and build, publishes to the VS Code Marketplace with `vsce publish --oidc` (Trusted Publishing, no token), and attaches the `.vsix` to the release.

To release: on GitHub, go to Releases → Draft a new release, create a new tag such as `v0.1.2` on `master`, write the notes (or click "Generate release notes"), and publish. A draft or a tag on its own does not publish anything.

The version in `package.json` is not used for releases; bump it when convenient so local builds carry a sensible version.

`vsce publish` does not run `npm run build`. To publish by hand, build first, or upload the `.vsix` from `npm run package` on the publisher page.
