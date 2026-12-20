/**
 * Renders a `{@link symbol}` reference into markdown.
 *
 * A link is emitted only when `symbol` is documented on the current page (so a
 * heading with a matching anchor exists). Otherwise the reference renders as a
 * plain code span - this keeps references to internal helpers, or to symbols
 * that live on another page, from producing dangling `#anchor` links that fail
 * the docs link checker.
 *
 * When `documentedNames` is omitted every reference is linked (legacy behavior,
 * used only when no documented-name set is threaded through).
 */
function renderJSDocLink(symbol: string, documentedNames?: Set<string>): string {
  if (!documentedNames || documentedNames.has(symbol)) {
    return `[\`${symbol}\`](#${symbol.toLowerCase()})`;
  }
  return `\`${symbol}\``;
}

// A URL target is left alone: `formatSeeTags` turns those into external links.
const JSDOC_SYMBOL_LINK =
  /\{@link(?:code|plain)?\s+([A-Za-z_$][\w$]*(?:\.[\w$]+)*)(?=[\s|}])\s*\|?\s*([^}]*?)\s*\}/g;

/**
 * Renders the `{@link symbol}` references in a JSDoc text as markdown.
 *
 * A reference with its own label renders as that label. A bare reference goes
 * through {@link renderJSDocLink}, gated on `documentedNames`; a member reference
 * such as `Options.name` has no heading of its own, so it renders as a code span.
 */
export function renderJSDocLinks(text: string, documentedNames?: Set<string>): string {
  return text.replace(JSDOC_SYMBOL_LINK, (_match, symbol: string, label: string) => {
    if (label) {
      return label;
    }
    return symbol.includes('.') ? `\`${symbol}\`` : renderJSDocLink(symbol, documentedNames);
  });
}
