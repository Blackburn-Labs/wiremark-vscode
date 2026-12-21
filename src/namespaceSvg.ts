// Core returns generated XML with quoted, escaped attributes. Work on tags only:
// visible text that happens to contain an ID or url(#...) must stay untouched.
const START_TAG = /<[A-Za-z][^>]*>/g;
const ATTRIBUTE = /(\s)([^\s=/>]+)(\s*=\s*)(["'])(.*?)\4/g;

/** Isolate every definition and matching local fragment in one core SVG. */
export function namespaceSvg(svg: string, prefix: string): string {
  const ids = new Map<string, string>();
  for (const tag of svg.matchAll(START_TAG)) {
    for (const attr of tag[0].matchAll(ATTRIBUTE)) {
      if (attr[2] === 'id') ids.set(attr[5], prefix + attr[5]);
    }
  }

  const rewriteUrls = (value: string): string => value.replace(
    /url\(\s*(["']?)#([^\s)'"]+)\1\s*\)/g,
    (reference, quote: string, id: string) => ids.has(id)
      ? `url(${quote}#${ids.get(id)}${quote})`
      : reference,
  );

  return svg.replace(START_TAG, tag => tag.replace(
    ATTRIBUTE,
    (attribute, space: string, name: string, equals: string, quote: string, value: string) => {
      let replacement = value;
      if (name === 'id') replacement = ids.get(value)!;
      else if (name === 'href' || name === 'xlink:href') {
        if (value.startsWith('#') && ids.has(value.slice(1))) {
          replacement = '#' + ids.get(value.slice(1));
        }
      } else replacement = rewriteUrls(value);
      return `${space}${name}${equals}${quote}${replacement}${quote}`;
    },
  )).replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g,
    (_style, open: string, css: string, close: string) => open + rewriteUrls(css) + close);
}
