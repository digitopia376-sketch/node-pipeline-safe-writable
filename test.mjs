import assert from 'node:assert/strict';
import { pipeline } from 'node:stream/promises';
import { SafeWritable, SimpleReadable } from './solution.mjs';

async function runTest() {
  const readable = new SimpleReadable('hello');
  const writable = new SafeWritable();

  await pipeline(readable, writable);

  assert.strictEqual(writable.endCount, 1, 'End should be called exactly once');
  console.log('TESTS PASSED');
}

runTest();
