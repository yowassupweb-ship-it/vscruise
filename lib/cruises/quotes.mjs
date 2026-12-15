const closingQuote = new Map([
  ['«', '»'], ['‹', '›'], ['„', '“'], ['“', '”'], ['"', '"'],
]);

export function stripOuterQuotes(value) {
  const text = value.trim();
  const first = text[0];
  const last = closingQuote.get(first);
  if (!last || !text.endsWith(last)) return text;

  const inner = text.slice(1, -1).trim();
  if (!inner) return text;
  if (first === last) return inner.includes(first) ? text : inner;

  let depth = 0;
  for (const char of inner) {
    if (char === first) depth++;
    if (char === last && --depth < 0) return text;
  }
  return depth === 0 ? inner : text;
}
