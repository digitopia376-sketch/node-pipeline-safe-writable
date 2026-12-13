import { Readable, Writable } from 'node:stream';

export class SafeWritable extends Writable {
  constructor(options) {
    super(options);
    this.endCount = 0;
  }

  _write(chunk, encoding, callback) {
    callback();
  }

  _final(callback) {
    this.endCount++;
    callback();
  }
}

export class SimpleReadable extends Readable {
  constructor(data) {
    super();
    this.data = data;
  }
  _read() {
    this.push(this.data);
    this.push(null);
  }
}
