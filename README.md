# Wiremark for VS Code

The [Wiremark](https://wiremark.dev/) extension for Visual Studio Code.
Write text-based wireframes inside Markdown and see them rendered as hand-drawn SVGs in VS Code's built-in Markdown preview.

![A wireframe block and its rendered preview side by side](docs/screenshot.png)

## Features

- Render fenced code blocks tagged `wireframe` or `wiremark`.
- Preview single screens or multi-screen flows using the bundled `@wiremark/core` renderer.
- Follow the editor's light or dark theme and refresh when the theme changes.
- Show structural errors inline while the rest of the Markdown document continues to render.
- Show non-fatal warnings below their wireframe while its SVG stays visible. Source line and column numbers start at 1 within that fence's Wiremark content, excluding the opening Markdown fence.
- Render locally without an external rendering service or a separate Wiremark CLI installation.

## Install from source

Requires VS Code 1.80 or later. To build the extension, use Node.js 24.5 or later and npm; Node.js is not a separate installation requirement for the packaged extension.

Clone this repository, then build the VSIX:

```sh
git clone https://github.com/Blackburn-Labs/wiremark-vscode.git
cd wiremark-vscode
npm ci
npm run package
```

The package command runs typecheck, tests, and the build, then prints the generated `.vsix` filename. In VS Code, run **Extensions: Install from VSIX...** from the Command Palette and select that file.

## Use in Markdown

Add a Wiremark code block to a Markdown file:

````markdown
```wireframe
Wireframe mobile
  Stack column gap=2
    Typography h4 "Sign in"
    TextField "Email"
    TextField "Password"
    Button "Sign in" contained
```
````

Open the Command Palette and run **Markdown: Open Preview to the Side**. Edit the Markdown source alongside its rendered preview. The `wiremark` fence name works the same way.

See [examples/demo.md](examples/demo.md) for multi-screen flows, both fence names, and an inline error example. The [language documentation](https://docs.wiremark.dev/) explains components, layout, and navigation between screens.

## Development

See the [development guide](docs/DEVELOPMENT.md) for F5 debugging, fast unit tests, and integration tests in downloaded VS Code runtimes.

## Resources and support

- [Wiremark documentation](https://docs.wiremark.dev/) and [component reference](https://docs.wiremark.dev/reference/components).
- [Wiremark Editor](https://editor.wiremark.dev/) for standalone editing in a browser.
- [Report an issue or request a feature](https://github.com/Blackburn-Labs/wiremark-vscode/issues).
- [Wiremark core](https://github.com/Blackburn-Labs/wiremark).

## Acknowledgments

Thanks to [@fenprace](https://github.com/fenprace) for the initial contribution that brought Wiremark previews to VS Code.

Licensed under the [MIT License](LICENSE).
