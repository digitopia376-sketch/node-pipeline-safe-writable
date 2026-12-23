import { Writable } from "node:stream";

/**
 * A Writable whose `end()` is idempotent.
 *
 * Context: nodejs/node#42866 reported that `stream/promises` pipeline called
 * `end()` twice on a Writable that overrides it. That bug was fixed in Node and
 * closed in January 2023, so it no longer reproduces on current releases — see
 * `test/index.test.mjs`, which asserts the single call.
 *
 * What remains useful, and what this class provides, is a base class that keeps
 * that guarantee regardless of the caller: a repeated or concurrent `end()` never
 * throws, never re-enters `_final`, and never runs `_onFinalize` twice.
 */
export class SafeWritable extends Writable {
  #endCalls = 0;
  #finalized = false;

  /** How many times `end()` was called on this stream. */
  get endCalls() {
    return this.#endCalls;
  }

  /** True once `_final` has completed. */
  get finalized() {
    return this.#finalized;
  }

  end(chunk, encoding, callback) {
    this.#endCalls += 1;
    if (this.#endCalls > 1) {
      // Redundant end(): acknowledge the callback and do nothing else.
      const cb =
        typeof chunk === "function"
          ? chunk
          : typeof encoding === "function"
            ? encoding
            : callback;
      if (typeof cb === "function") process.nextTick(cb);
      return this;
    }
    return super.end(chunk, encoding, callback);
  }

  _final(callback) {
    if (this.#finalized) {
      callback();
      return;
    }
    this.#finalized = true;
    let result;
    try {
      result = this._onFinalize();
    } catch (error) {
      callback(error);
      return;
    }
    if (result && typeof result.then === "function") {
      result.then(
        () => callback(),
        (error) => callback(error),
      );
      return;
    }
    callback();
  }

  /**
   * Hook for subclasses: runs exactly once, from `_final`.
   * May be async — the stream finishes when the returned promise settles.
   * @returns {void | Promise<void>}
   */
  _onFinalize() {}
}

export default SafeWritable;
