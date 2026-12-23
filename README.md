# node-pipeline-safe-writable

[![npm](https://img.shields.io/npm/v/node-pipeline-safe-writable.svg)](https://www.npmjs.com/package/node-pipeline-safe-writable)

A `Writable` whose `end()` is idempotent: a repeated or concurrent `end()` never
throws and never re-runs finalisation.

## Background

[nodejs/node#42866](https://github.com/nodejs/node/issues/42866) reported that
`stream/promises` `pipeline()` called `end()` twice on a `Writable` that overrides
it. That issue is **closed as completed** (January 2023): current Node releases call
`end()` once, and this repository asserts that in its first test rather than
assuming it.

What this package still provides is the defensive side of that story: a base class
that keeps the guarantee whatever the caller does — a second `end()`, a `pipeline`
retry, or a subclass that wraps `end()` itself.

## Usage

```js
import { SafeWritable } from "node-pipeline-safe-writable";

class Collector extends SafeWritable {
  constructor() {
    super();
    this.chunks = [];
  }

  _write(chunk, _encoding, callback) {
    this.chunks.push(chunk);
    callback();
  }

  // Runs exactly once, from _final. May be async: a returned promise is awaited.
  async _onFinalize() {
    await flushToDisk(this.chunks);
  }
}
```

## API

### `class SafeWritable extends Writable`

| Member | Description |
| --- | --- |
| `endCalls` | How many times `end()` was called on this stream. |
| `finalized` | `true` once `_final` has completed. |
| `_onFinalize()` | Hook for subclasses. Runs exactly once. A returned promise is awaited; a thrown or rejected error surfaces as a stream error. |

A redundant `end()` acknowledges its callback (if any) on the next tick and does
nothing else: no `ERR_STREAM_ALREADY_FINISHED`, no second `_final`, no second
`_onFinalize`.

## Tests

```bash
npm test   # node --test
```

8 tests: `pipeline` drives `end()` once, a second and third `end()` do not
re-finalise, callbacks are still acknowledged, async and failing `_onFinalize`,
write-after-end stays non-throwing, and a subclass wrapping `end()` still sees a
single call.

CI runs the suite on Node 20, 22 and 24.

## Compatibility

Node.js >= 20.

## License

MIT
