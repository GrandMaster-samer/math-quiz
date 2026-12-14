// The service worker must list every file of the app, and its version must follow their content.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root));
const sw = read('sw.js').toString();
const files = [...sw.match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => (m[1] === './' ? 'index.html' : m[1]));

test('every app file is available offline', () => {
  for (const dir of ['js', 'css', 'icons']) {
    for (const name of readdirSync(new URL(dir, root))) assert.ok(files.includes(`${dir}/${name}`), `${dir}/${name} is missing in sw.js`);
  }
  for (const file of files) assert.ok(existsSync(new URL(file, root)), `${file} does not exist`);
});

test('the offline version matches the files', () => {
  const hash = createHash('sha256');
  for (const file of files) hash.update(file.endsWith('.png') ? read(file) : read(file).toString().replace(/\r\n/g, '\n'));
  const version = hash.digest('hex').slice(0, 12);
  assert.equal(sw.match(/VERSION = '(\w+)'/)[1], version, `files changed: set VERSION to '${version}' in sw.js`);
});

test('no unsafe HTML or Math.random in the app', () => {
  for (const file of files.filter((f) => f.endsWith('.js'))) {
    assert.doesNotMatch(read(file).toString(), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|Math\.random|eval\(/, file);
  }
});
