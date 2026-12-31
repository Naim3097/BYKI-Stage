// A wrapper for secret values read from the environment.
//
// The value comes out only through reveal(). Logging, JSON.stringify, string
// conversion and util.inspect all print "[redacted]", so a secret cannot reach a
// log line by accident (05-commerce-architecture.md §9.10, "Logging").

const INSPECT = Symbol.for('nodejs.util.inspect.custom');

export class Secret {
  #value;

  constructor(value) {
    this.#value = String(value);
  }

  reveal() {
    return this.#value;
  }

  get length() {
    return this.#value.length;
  }

  toString() {
    return '[redacted]';
  }

  toJSON() {
    return '[redacted]';
  }

  [INSPECT]() {
    return '[redacted]';
  }
}

/** Returns the raw value of a Secret, a string unchanged, or '' for null and undefined. */
export function reveal(value) {
  if (value instanceof Secret) return value.reveal();
  return value == null ? '' : String(value);
}
