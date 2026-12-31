// fill(): {name} tokens in a words string, filled at run time (contracts §5, §8). A module with no imports, so
// a page that only fills tokens does not load the Text chunk (request obd2-002). Text.jsx re-exports it.

const dev = () => Boolean(import.meta.env?.DEV);

/**
 * Fills {name} tokens from `values`. A token without a value makes the whole string null, so the line
 * hides instead of showing a gap. Strings without tokens are returned as they are.
 */
export function fill(text, values) {
  if (text === null || text === undefined) return null;
  const s = String(text);
  if (!s.includes('{')) return s;
  let missing = false;
  const out = s.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (token, name) => {
    const v = values?.[name];
    if (v === undefined || v === null || v === '') {
      missing = true;
      return token;
    }
    return String(v);
  });
  if (missing && dev()) console.warn(`[Text] a {name} value is missing, so the line is hidden: "${s}"`);
  return missing ? null : out;
}
