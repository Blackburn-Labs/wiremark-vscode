// @wiremark/core ships plain JS without typings; declare only what we use.
declare module '@wiremark/core' {
  export interface RenderOptions {
    theme?: 'light' | 'dark';
    embedFont?: boolean;
  }

  /** Non-fatal diagnostics; locations are 1-based within the rendered source. */
  export interface Diagnostic {
    severity: 'warning' | 'error';
    message: string;
    loc?: { line: number; col?: number };
  }

  export function render(
    source: string,
    options?: RenderOptions,
  ): { svg: string; diagnostics: Diagnostic[] };
}
