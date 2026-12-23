import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { SafeWritable } from "../index.mjs";

class Collect extends SafeWritable {
  constructor(options) {
    super(options);
    this.chunks = [];
    this.finalizedCount = 0;
  }

  _write(chunk, _encoding, callback) {
    this.chunks.push(chunk);
    callback();
  }

  _onFinalize() {
    this.finalizedCount += 1;
  }
}

test("pipeline drives end() exactly once (the upstream bug no longer reproduces)", async () => {
  const writable = new Collect();
  await pipeline(Readable.from(["hello ", "world"]), writable);

  assert.equal(writable.endCalls, 1);
  assert.equal(writable.finalizedCount, 1);
  assert.equal(writable.finalized, true);
  assert.equal(Buffer.concat(writable.chunks).toString(), "hello world");
});

test("a second end() does not throw and does not re-finalise", async () => {
  const writable = new Collect();
  writable.end("first");
  await new Promise((resolve) => writable.on("finish", resolve));

  assert.equal(writable.finalizedCount, 1);

  assert.doesNotThrow(() => writable.end("second"));
  assert.doesNotThrow(() => writable.end());

  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(writable.endCalls, 3);
  assert.equal(writable.finalizedCount, 1);
});

test("a callback passed to a redundant end() is still called", async () => {
  const writable = new Collect();
  writable.end("data");
  await new Promise((resolve) => writable.on("finish", resolve));

  let called = false;
  await new Promise((resolve) => {
    writable.end(() => {
      called = true;
      resolve();
    });
  });
  assert.equal(called, true);
});

test("the end() callback of the first call is called", async () => {
  const writable = new Collect();
  let called = false;
  await new Promise((resolve) => {
    writable.end("data", () => {
      called = true;
      resolve();
    });
  });
  assert.equal(called, true);
  assert.equal(writable.finalizedCount, 1);
});

test("_onFinalize may be asynchronous", async () => {
  let hooks = 0;
  class AsyncFinal extends SafeWritable {
    _write(_chunk, _encoding, callback) {
      callback();
    }

    async _onFinalize() {
      await new Promise((resolve) => setTimeout(resolve, 20));
      hooks += 1;
    }
  }

  const writable = new AsyncFinal();
  writable.end("data");
  await new Promise((resolve) => writable.on("finish", resolve));

  assert.equal(hooks, 1);
  assert.equal(writable.finalizedCount ?? writable.finalized, true);
});

test("_onFinalize errors surface as stream errors", async () => {
  class Failing extends SafeWritable {
    _write(_chunk, _encoding, callback) {
      callback();
    }

    _onFinalize() {
      throw new Error("finalize failed");
    }
  }

  const writable = new Failing();
  writable.on("error", () => {});
  writable.end("data");
  await new Promise((resolve) => writable.on("error", resolve));
  assert.equal(writable.finalized, true);
});

test("writing after end() is rejected without throwing", async () => {
  const writable = new Collect();
  writable.end("data");
  await new Promise((resolve) => writable.on("finish", resolve));

  // Modern Node auto-destroys the stream on finish: write() returns false instead
  // of emitting an error. What matters here is that it never throws.
  assert.doesNotThrow(() => writable.write("late"));
});

test("a subclass that wraps end() still sees a single call through pipeline", async () => {
  // Keeps an eye on the Node behaviour this package was written about: if a future
  // Node release called end() twice again, this assertion fails first.
  let calls = 0;
  class Wrapped extends SafeWritable {
    _write(_chunk, _encoding, callback) {
      callback();
    }

    end(...args) {
      calls += 1;
      return super.end(...args);
    }
  }
  await pipeline(Readable.from(["x"]), new Wrapped());
  assert.equal(calls, 1);
});
