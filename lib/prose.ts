/**
 * Source prose sometimes carries single newlines mid-sentence (legacy import
 * artifacts). Collapse those to spaces while preserving paragraph breaks.
 */
export function normalizeProse(text: string): string {
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) =>
      paragraph.replace(/\r?\n/g, " ").replace(/[ \t]{2,}/g, " ").trim()
    )
    .filter(Boolean)
    .join("\n\n");
}
