import type { Diagnostic } from '@wiremark/core';

/** Keep every core-provided value as text, including source locations. */
export function renderDiagnostics(
  diagnostics: Diagnostic[],
  escapeHtml: (value: string) => string,
): string {
  if (diagnostics.length === 0) return '';

  const text = (value: unknown) => escapeHtml(String(value));
  const items = diagnostics.map(({ severity, message, loc }) => {
    const severityClass = severity === 'error' ? 'error' : 'warning';
    const location = loc
      ? ` (line ${text(loc.line)}${loc.col === undefined ? '' : `, column ${text(loc.col)}`} within this fence)`
      : '';
    return `<li><strong class="wiremark-diagnostic-${severityClass}">${text(severity)}</strong>${location}: ${text(message)}</li>`;
  }).join('');

  return `<ul class="wiremark-diagnostics" aria-label="Wiremark diagnostics">${items}</ul>`;
}
