import type { MarkdownIt, RendererRule } from 'markdown-it';
import { render } from '@wiremark/core';
import { namespaceSvg } from './namespaceSvg.ts';
import { renderDiagnostics } from './renderDiagnostics.ts';

export type WiremarkTheme = 'light' | 'dark';

export interface WiremarkPluginOptions {
  /** Called on every render so the SVG follows the current editor theme. */
  getTheme: () => WiremarkTheme;
}

const LANGUAGES = new Set(['wireframe', 'wiremark']);

/**
 * markdown-it plugin that renders ```wireframe and ```wiremark fences as inline wiremark SVG.
 * Structural errors render as an inline message so one bad block cannot
 * break the rest of the preview; all other fences go to the default renderer.
 */
export function wiremarkPlugin(md: MarkdownIt, options: WiremarkPluginOptions): void {
  const defaultFence = md.renderer.rules.fence!;

  const wiremarkFence: RendererRule = (tokens, idx, opts, env, self) => {
    const token = tokens[idx];
    const language = token.info.trim().split(/\s+/)[0];
    if (!LANGUAGES.has(language)) return defaultFence(tokens, idx, opts, env, self);

    // Work on an attribute copy: VS Code caches tokens across preview renders.
    const renderWrapperAttrs = (className: string): string => {
      const attrs = token.attrs?.filter(([name]) => name !== 'class') ?? [];
      const classes = new Set(
        (token.attrs ?? []).filter(([name]) => name === 'class')
          .flatMap(([, value]) => String(value).split(/\s+/)).filter(Boolean),
      );
      classes.add(className);
      attrs.push(['class', [...classes].join(' ')]);
      return self.renderAttrs({ attrs });
    };

    try {
      const { svg, diagnostics } = render(token.content, { theme: options.getTheme() });
      // One token array renders one Markdown document. The Wiremark ordinal
      // distinguishes identical fences while keeping SVGs stable on refresh
      // and ordinary prose edits, so VS Code can retain unchanged preview nodes.
      let ordinal = 0;
      for (let i = 0; i < idx; i++) {
        if (tokens[i].type === 'fence' && LANGUAGES.has(tokens[i].info.trim().split(/\s+/)[0])) {
          ordinal++;
        }
      }
      const isolatedSvg = namespaceSvg(svg, `wiremark-${ordinal}-`);
      return `<div${renderWrapperAttrs('wiremark')}>${isolatedSvg}${renderDiagnostics(diagnostics, md.utils.escapeHtml)}</div>\n`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // VS Code ignores PRE elements in its source-line map. Keep the marker
      // on a DIV so errors remain reachable through preview navigation too.
      return `<div${renderWrapperAttrs('wiremark-error-container')}><pre class="wiremark-error">wiremark: ${md.utils.escapeHtml(message)}\nSource lines are 1-based within this fence.</pre></div>\n`;
    }
  };

  md.renderer.rules.fence = wiremarkFence;
}
