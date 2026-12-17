import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const read = name => readFileSync(new URL(name, import.meta.url));

// naptha/tessdata 806cd9adc8c6e8abc11c782db1818c990576bebc, 4.0.0_best_int.
// Match the distributor, not the larger floating-point tessdata_best model.
export function verifyEnglish(bytes) {
  assert.equal(sha(bytes), '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91', 'English model archive drift');
  assert.equal(sha(gunzipSync(bytes)), '5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747', 'English model content drift');
}

export function verifyOCR() {
  const model = read('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz');
  verifyEnglish(model);
  const approved = JSON.parse(read('approved-evidence.json')).files;
  const match = (path, bytes) => {
    const entries = approved.filter(file => file.path === path);
    assert.equal(entries.length, 1, path);
    assert.equal(sha(bytes), entries[0].sha256, path);
  };
  match('vendor/ocr/lang/eng.traineddata.gz', model);
  const core = 'node_modules/tesseract.js-core/';
  for (const variant of ['', '-simd', '-lstm', '-simd-lstm']) {
    for (const extension of ['.wasm', '.wasm.js']) {
      const name = 'tesseract-core' + variant + extension;
      match('vendor/ocr/core/' + name, read(core + name));
    }
  }
  const license = read(core + 'LICENSE');
  // naptha/tesseract.js-core 027867a5ab2e2e5b3736757b199b39e07706cf99
  assert.equal(sha(license), 'c6596eb7be8581c18be736c846fb9173b69eccf6ef94c5135893ec56bd92ba08');
  match('vendor/ocr/licenses/tesseract.js-core-LICENSE', license);
}
