// One JSON line per event. Never request bodies, names, emails, phones, addresses,
// tokens, Authorization headers, JWTs, keys or payment links
// (05-commerce-architecture.md §9.10, "Logging"). As a second guard, every line is
// scrubbed of the configured secret values before it is written.

/**
 * @param {{ secrets?: string[], sink?: { log: Function, error: Function } }} [options]
 */
export function createLogger({ secrets = [], sink = console } = {}) {
  // 6: the shortest valid early access code (ruling C30). env.js passes other secrets from 8.
  const values = secrets.filter((s) => typeof s === 'string' && s.length >= 6);

  function scrub(text) {
    let out = text;
    for (const value of values) out = out.split(value).join('[redacted]');
    return out;
  }

  function write(level, fields) {
    let line;
    try {
      line = JSON.stringify({ level, at: new Date().toISOString(), ...fields });
    } catch {
      line = JSON.stringify({ level, at: new Date().toISOString(), note: 'unserialisable log fields' });
    }
    line = scrub(line);
    if (level === 'error') sink.error(line);
    else sink.log(line);
  }

  return {
    info: (fields) => write('info', fields),
    warn: (fields) => write('warn', fields),
    error: (fields) => write('error', fields),
    scrub,
  };
}

/** A safe summary of an error for logs: its name, code and stack, never request data. */
export function describeError(err) {
  if (!err || typeof err !== 'object') return { message: String(err) };
  return {
    name: err.name,
    code: err.code,
    message: typeof err.message === 'string' ? err.message.slice(0, 300) : undefined,
    stack: typeof err.stack === 'string' ? err.stack.split('\n').slice(0, 8).join('\n') : undefined,
  };
}

/** A logger that drops everything, for tests. */
export const silentLogger = { info() {}, warn() {}, error() {}, scrub: (t) => t };
